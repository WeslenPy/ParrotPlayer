//! Rewrites streamed AAC as a plain M4A file, without touching the audio.
//!
//! What yt-dlp joins from a stream plays, but badly: bare AAC (YouTube) has no
//! duration, and each piece of a fragmented MP4 (SoundCloud) brings an index of
//! its own, which players take for the index of the whole file. A plain M4A has
//! one index, so the duration and the seek bar are right everywhere.

use std::{
    fs::File,
    io::{self, BufReader, BufWriter, Read, Seek, SeekFrom, Write},
    path::Path,
};

/// Samples of audio in each AAC frame.
const FRAME: u32 = 1024;
const FRAMES_PER_CHUNK: usize = 50;
/// Indexes are read to memory; one this large means a damaged file.
const LARGEST_INDEX: u64 = 64 << 20;

const RATES: [u32; 13] = [
    96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000, 12_000, 11_025, 8_000,
    7_350,
];

/// Where the audio is in the original file.
#[derive(Default)]
struct Audio {
    /// The `stsd` box, which describes the codec.
    description: Vec<u8>,
    /// Units per second of the frame durations.
    timescale: u32,
    /// Offset and size of each frame.
    frames: Vec<(u64, u32)>,
    /// How many frames in a row have each duration.
    durations: Vec<(u32, u32)>,
}

impl Audio {
    fn push(&mut self, offset: u64, size: u32, duration: u32) {
        self.frames.push((offset, size));
        match self.durations.last_mut() {
            Some((count, last)) if *last == duration => *count += 1,
            _ => self.durations.push((1, duration)),
        }
    }

    fn length(&self) -> u64 {
        self.durations
            .iter()
            .map(|(count, duration)| u64::from(*count) * u64::from(*duration))
            .sum()
    }
}

/// Writes `input` to `output` as a plain M4A and returns its duration in
/// seconds. Returns `None`, and writes nothing, when the file is of another
/// kind and should be kept as it is.
pub fn repack(input: &Path, output: &Path) -> io::Result<Option<f64>> {
    let mut source = BufReader::new(File::open(input)?);
    let mut start = [0; 8];
    if source.read_exact(&mut start).is_err() {
        return Ok(None);
    }
    source.rewind()?;
    let size = source.get_ref().metadata()?.len();
    let audio = if &start[4..] == b"ftyp" {
        read_fragments(&mut source, size)?
    } else {
        read_adts(&mut source, size)?
    };
    let Some(audio) = audio.filter(|a| !a.frames.is_empty() && a.timescale > 0) else {
        return Ok(None);
    };
    let Some(header) = header(&audio) else {
        return Ok(None);
    };

    let mut target = BufWriter::new(File::create(output)?);
    target.write_all(&header)?;
    for (offset, size) in &audio.frames {
        let position = source.stream_position()?;
        source.seek_relative(*offset as i64 - position as i64)?;
        let copied = io::copy(&mut source.by_ref().take(u64::from(*size)), &mut target)?;
        if copied != u64::from(*size) {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
    }
    target.into_inner()?.sync_all()?;
    Ok(Some(audio.length() as f64 / f64::from(audio.timescale)))
}

/// Bare AAC: frames that each start with a small header. Every piece of the
/// stream begins with an ID3 tag, which is skipped.
fn read_adts(source: &mut BufReader<File>, size: u64) -> io::Result<Option<Audio>> {
    let mut audio = Audio::default();
    let mut format = None;
    let mut at = 0;
    // The smallest header has 7 bytes. A frame cut short at the end is dropped.
    while at + 10 <= size {
        let mut head = [0; 10];
        source.read_exact(&mut head)?;
        let length = if head.starts_with(b"ID3") {
            let body = head[6..]
                .iter()
                .fold(0, |total, byte| total << 7 | u64::from(byte & 0x7f));
            let footer = if head[5] & 0x10 != 0 { 10 } else { 0 };
            10 + body + footer
        } else {
            if head[0] != 0xff || head[1] & 0xf6 != 0xf0 || head[6] & 0x03 != 0 {
                return Ok(None);
            }
            let profile = head[2] >> 6;
            let rate = head[2] >> 2 & 0x0f;
            let channels = (head[2] & 1) << 2 | head[3] >> 6;
            if *format.get_or_insert((profile, rate, channels)) != (profile, rate, channels) {
                return Ok(None);
            }
            let header = if head[1] & 1 == 1 { 7 } else { 9 };
            let length =
                u32::from(head[3] & 3) << 11 | u32::from(head[4]) << 3 | u32::from(head[5]) >> 5;
            if length <= header {
                return Ok(None);
            }
            if at + u64::from(length) <= size {
                audio.push(at + u64::from(header), length - header, FRAME);
            }
            u64::from(length)
        };
        at += length;
        source.seek_relative(length as i64 - 10)?;
    }
    let Some((profile, rate, channels)) = format else {
        return Ok(None);
    };
    let Some(hertz) = RATES.get(usize::from(rate)) else {
        return Ok(None);
    };
    if channels == 0 {
        return Ok(None);
    }
    audio.timescale = *hertz;
    audio.description = describe_aac(profile + 1, rate, channels, *hertz);
    Ok(Some(audio))
}

fn describe_aac(kind: u8, rate: u8, channels: u8, hertz: u32) -> Vec<u8> {
    let config = [kind << 3 | rate >> 1, rate << 7 | channels << 3];
    let descriptor = |tag: u8, parts: &[&[u8]]| {
        let body = parts.concat();
        [&[tag, body.len() as u8], body.as_slice()].concat()
    };
    let decoder = descriptor(
        4,
        &[
            // AAC, audio stream; buffer size and bit rates are left unknown.
            &[0x40, 0x15],
            &[0; 11],
            &descriptor(5, &[&config]),
        ],
    );
    let stream = descriptor(3, &[&[0, 1, 0], &decoder, &descriptor(6, &[&[2]])]);
    let count = if channels == 7 { 8 } else { channels };
    let entry = atom(
        b"mp4a",
        &[
            &[0, 0, 0, 0, 0, 0, 0, 1],
            &[0; 8],
            &[0, count, 0, 16, 0, 0, 0, 0],
            &(hertz << 16).to_be_bytes(),
            &atom(b"esds", &[&[0; 4], &stream]),
        ],
    );
    atom(b"stsd", &[&[0; 4], &1_u32.to_be_bytes(), &entry])
}

/// MP4 made of `moof` pieces, with a single audio track.
fn read_fragments(source: &mut BufReader<File>, size: u64) -> io::Result<Option<Audio>> {
    let mut audio = Audio::default();
    let mut defaults = (0, 0);
    let mut at = 0;
    while at + 8 <= size {
        source.seek(SeekFrom::Start(at))?;
        let mut head = [0; 8];
        source.read_exact(&mut head)?;
        let kind = &head[4..];
        let mut header = 8;
        let mut length = u64::from(number(&head, 0).unwrap_or_default());
        if length == 1 {
            let mut long = [0; 8];
            source.read_exact(&mut long)?;
            length = u64::from_be_bytes(long);
            header = 16;
        } else if length == 0 {
            length = size - at;
        }
        if length < header || length > size - at {
            // Cut short: what came before it still counts.
            break;
        }
        if kind == b"moov" || kind == b"moof" {
            if length > LARGEST_INDEX {
                return Ok(None);
            }
            let mut body = vec![0; (length - header) as usize];
            source.read_exact(&mut body)?;
            let understood = if kind == b"moov" {
                read_track(&body, &mut audio).map(|found| defaults = found)
            } else {
                read_fragment(&body, at, size, defaults, &mut audio)
            };
            if understood.is_none() {
                return Ok(None);
            }
        }
        at += length;
    }
    Ok(Some(audio).filter(|a| !a.description.is_empty()))
}

/// Returns the default duration and size of the frames.
fn read_track(moov: &[u8], audio: &mut Audio) -> Option<(u32, u32)> {
    let mut tracks = atoms(moov).filter(|(kind, _)| kind == b"trak");
    let (_, track) = tracks.next()?;
    if tracks.next().is_some() {
        return None;
    }
    let media = find(track, b"mdia")?;
    let clock = find(media, b"mdhd")?;
    // Version 1 has 64-bit dates before it.
    audio.timescale = number(clock, if clock.first()? == &1 { 20 } else { 12 })?;
    let table = find(find(media, b"minf")?, b"stbl")?;
    let description = find(table, b"stsd")?;
    // Anything else, such as `enca`, which is encrypted, is left alone.
    if description.get(12..16)? != b"mp4a" {
        return None;
    }
    audio.description = atom(b"stsd", &[description]);
    let defaults = find(find(moov, b"mvex")?, b"trex")?;
    Some((number(defaults, 12)?, number(defaults, 16)?))
}

fn read_fragment(
    moof: &[u8],
    start: u64,
    file_size: u64,
    (mut duration, mut size): (u32, u32),
    audio: &mut Audio,
) -> Option<()> {
    let track = find(moof, b"traf")?;
    let head = find(track, b"tfhd")?;
    let flags = number(head, 0)?;
    let mut base = start;
    let mut at = 8;
    if flags & 0x01 != 0 {
        base = u64::from(number(head, at)?) << 32 | u64::from(number(head, at + 4)?);
        at += 8;
    }
    if flags & 0x02 != 0 {
        at += 4;
    }
    if flags & 0x08 != 0 {
        duration = number(head, at)?;
        at += 4;
    }
    if flags & 0x10 != 0 {
        size = number(head, at)?;
    }

    for (_, run) in atoms(track).filter(|(kind, _)| kind == b"trun") {
        let flags = number(run, 0)?;
        let count = number(run, 4)?;
        if flags & 0x01 == 0 {
            return None;
        }
        let mut offset = base.checked_add_signed(i64::from(number(run, 8)? as i32))?;
        let mut at = if flags & 0x04 != 0 { 16 } else { 12 };
        let mut field = |present: u32, default: u32| {
            if flags & present == 0 {
                return Some(default);
            }
            at += 4;
            number(run, at - 4)
        };
        for _ in 0..count {
            let duration = field(0x100, duration)?;
            let size = field(0x200, size)?;
            field(0x400, 0)?;
            field(0x800, 0)?;
            let end = offset.checked_add(u64::from(size))?;
            if size == 0 || end > file_size {
                return Some(());
            }
            audio.push(offset, size, duration);
            offset = end;
        }
    }
    Some(())
}

/// Everything before the audio. `None` if the file would be too large.
fn header(audio: &Audio) -> Option<Vec<u8>> {
    let length = u32::try_from(audio.length()).ok()?;
    let data: u64 = audio.frames.iter().map(|(_, size)| u64::from(*size)).sum();
    let data = u32::try_from(data).ok()?.checked_add(8)?;
    let ftyp = atom(b"ftyp", &[b"M4A ", &[0; 4], b"M4A mp42isom"]);
    // The index holds positions that depend on its own size, which they do not
    // change.
    let size = ftyp.len() + index(audio, length, 0)?.len() + 8;
    let moov = index(audio, length, u32::try_from(size).ok()?)?;
    Some([&ftyp, &moov, &data.to_be_bytes()[..], b"mdat"].concat())
}

fn index(audio: &Audio, length: u32, data_start: u32) -> Option<Vec<u8>> {
    const MATRIX: [u32; 9] = [0x1_0000, 0, 0, 0, 0x1_0000, 0, 0, 0, 0x4000_0000];
    let long =
        |values: &[u32]| -> Vec<u8> { values.iter().flat_map(|v| v.to_be_bytes()).collect() };
    let matrix = long(&MATRIX);
    let count = u32::try_from(audio.frames.len()).ok()?;

    let durations: Vec<_> = audio.durations.iter().flat_map(|(n, d)| [*n, *d]).collect();
    let sizes: Vec<_> = audio.frames.iter().map(|(_, size)| *size).collect();
    let mut positions = Vec::new();
    let mut position = data_start;
    for chunk in sizes.chunks(FRAMES_PER_CHUNK) {
        positions.push(position);
        position = position.checked_add(chunk.iter().sum())?;
    }
    let chunks = positions.len() as u32;
    let full = FRAMES_PER_CHUNK as u32;
    let mut layout = vec![1, full, 1];
    match count % full {
        0 => {}
        rest if chunks == 1 => layout[1] = rest,
        rest => layout.extend([chunks, rest, 1]),
    }

    let table = atom(
        b"stbl",
        &[
            &audio.description,
            &atom(
                b"stts",
                &[&long(&[0, audio.durations.len() as u32]), &long(&durations)],
            ),
            &atom(
                b"stsc",
                &[&long(&[0, layout.len() as u32 / 3]), &long(&layout)],
            ),
            &atom(b"stsz", &[&long(&[0, 0, count]), &long(&sizes)]),
            &atom(b"stco", &[&long(&[0, chunks]), &long(&positions)]),
        ],
    );
    let here = atom(b"url ", &[&long(&[1])]);
    let media = atom(
        b"minf",
        &[
            &atom(b"smhd", &[&[0; 8]]),
            &atom(b"dinf", &[&atom(b"dref", &[&long(&[0, 1]), &here])]),
            &table,
        ],
    );
    // 0x55c4 is the code of an undetermined language.
    let clock = long(&[0, 0, 0, audio.timescale, length, 0x55c4_0000]);
    let track = atom(
        b"trak",
        &[
            // Enabled and in the movie; full volume.
            &atom(
                b"tkhd",
                &[
                    &long(&[3, 0, 0, 1, 0, length, 0, 0, 0, 0x0100_0000]),
                    &matrix,
                    &[0; 8],
                ],
            ),
            &atom(
                b"mdia",
                &[
                    &atom(b"mdhd", &[&clock]),
                    &atom(b"hdlr", &[&[0; 8], b"soun", &[0; 13]]),
                    &media,
                ],
            ),
        ],
    );
    let movie = atom(
        b"mvhd",
        &[
            &long(&[
                0,
                0,
                0,
                audio.timescale,
                length,
                0x1_0000,
                0x0100_0000,
                0,
                0,
            ]),
            &matrix,
            &[0; 24],
            &long(&[2]),
        ],
    );
    Some(atom(b"moov", &[&movie, &track]))
}

fn atom(kind: &[u8; 4], parts: &[&[u8]]) -> Vec<u8> {
    let size = 8 + parts.iter().map(|p| p.len()).sum::<usize>();
    let mut out = Vec::with_capacity(size);
    out.extend((size as u32).to_be_bytes());
    out.extend(kind);
    parts.iter().for_each(|p| out.extend(*p));
    out
}

/// The boxes directly inside another one.
fn atoms(mut data: &[u8]) -> impl Iterator<Item = (&[u8], &[u8])> {
    std::iter::from_fn(move || {
        let size = number(data, 0)? as usize;
        let body = data.get(8..size)?;
        let kind = &data[4..8];
        data = &data[size..];
        Some((kind, body))
    })
}

fn find<'a>(data: &'a [u8], wanted: &[u8; 4]) -> Option<&'a [u8]> {
    atoms(data).find_map(|(kind, body)| (kind == wanted).then_some(body))
}

fn number(data: &[u8], at: usize) -> Option<u32> {
    let bytes = data.get(at..at + 4)?;
    Some(u32::from_be_bytes(bytes.try_into().ok()?))
}

#[cfg(test)]
mod tests {
    use std::{fs, path::PathBuf};

    use lofty::file::AudioFile;

    use super::*;

    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("parrot-m4a-{name}-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    /// Stereo AAC at 44.1 kHz.
    fn adts(payload: &[u8]) -> Vec<u8> {
        let length = payload.len() + 7;
        let mut frame = vec![
            0xff,
            0xf1,
            0x50,
            0x80 | (length >> 11) as u8,
            (length >> 3) as u8,
            (length << 5) as u8 | 0x1f,
            0xfc,
        ];
        frame.extend(payload);
        frame
    }

    /// What the plain file holds, frame by frame.
    fn frames(path: &Path) -> Vec<Vec<u8>> {
        let file = fs::read(path).unwrap();
        let track = find(find(&file, b"moov").unwrap(), b"trak").unwrap();
        let media = find(find(track, b"mdia").unwrap(), b"minf").unwrap();
        let table = find(media, b"stbl").unwrap();
        let (sizes, chunks) = (find(table, b"stsz").unwrap(), find(table, b"stco").unwrap());
        let mut at = 0;
        (0..number(sizes, 8).unwrap() as usize)
            .map(|n| {
                if n % FRAMES_PER_CHUNK == 0 {
                    at = number(chunks, 8 + n / FRAMES_PER_CHUNK * 4).unwrap() as usize;
                }
                let size = number(sizes, 12 + n * 4).unwrap() as usize;
                at += size;
                file[at - size..at].to_vec()
            })
            .collect()
    }

    #[test]
    fn repacks_bare_aac() {
        let dir = folder("adts");
        let (input, output) = (dir.join("in"), dir.join("out.m4a"));
        let payloads: Vec<_> = (0..120_u8).map(|n| vec![n; 20 + usize::from(n)]).collect();
        let mut stream = Vec::new();
        for (n, payload) in payloads.iter().enumerate() {
            if n % 40 == 0 {
                stream.extend(b"ID3\x03\0\0\0\0\0\x05tag!!");
            }
            stream.extend(adts(payload));
        }
        // The last frame is incomplete.
        stream.extend(&adts(&[7; 90])[..40]);
        fs::write(&input, stream).unwrap();

        let duration = repack(&input, &output).unwrap().unwrap();
        assert!((duration - 120.0 * 1024.0 / 44_100.0).abs() < 1e-6);
        assert_eq!(frames(&output), payloads);
        let read = lofty::read_from_path(&output).unwrap();
        assert!((read.properties().duration().as_secs_f64() - duration).abs() < 0.01);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn repacks_fragments() {
        let dir = folder("fragments");
        let (input, output) = (dir.join("in"), dir.join("out.m4a"));
        let long =
            |values: &[u32]| -> Vec<u8> { values.iter().flat_map(|v| v.to_be_bytes()).collect() };
        let table = atom(b"stbl", &[&describe_aac(2, 4, 2, 44_100)]);
        let media = [
            atom(b"mdhd", &[&long(&[0, 0, 0, 44_100, 0, 0])]),
            atom(b"minf", &[&table]),
        ]
        .concat();
        let track = atom(b"trak", &[&atom(b"mdia", &[&media])]);
        let defaults = atom(b"mvex", &[&atom(b"trex", &[&long(&[0, 1, 1, 1024, 0, 0])])]);
        let mut stream = atom(b"ftyp", &[b"iso5"]);
        stream.extend(atom(b"moov", &[&track, &defaults]));
        for n in 0..3_u8 {
            let run = |offset| {
                let run = atom(b"trun", &[&long(&[0x201, 2, offset, 5, 6])]);
                let head = atom(b"tfhd", &[&long(&[0x02_0000, 1])]);
                atom(b"moof", &[&atom(b"traf", &[&head, &run])])
            };
            stream.extend(run(run(0).len() as u32 + 8));
            stream.extend(atom(b"mdat", &[&[n; 5], &[n + 100; 6]]));
        }
        fs::write(&input, stream).unwrap();

        let duration = repack(&input, &output).unwrap().unwrap();
        assert!((duration - 6.0 * 1024.0 / 44_100.0).abs() < 1e-6);
        let expected: Vec<_> = (0..3_u8)
            .flat_map(|n| [vec![n; 5], vec![n + 100; 6]])
            .collect();
        assert_eq!(frames(&output), expected);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn leaves_other_files_alone() {
        let dir = folder("others");
        let (input, output) = (dir.join("in"), dir.join("out.m4a"));
        for content in [
            &b""[..],
            b"OggS and then some more",
            b"\xff\xfb\x90\x00 an mp3 frame",
            b"\0\0\0\x0cftypM4A \0\0\0\x08moov",
            b"\0\0\0\x0cftypM4A \xff\xff\xff\xffmoov",
        ] {
            fs::write(&input, content).unwrap();
            assert_eq!(repack(&input, &output).unwrap(), None);
            assert!(!output.exists());
        }
        fs::remove_dir_all(dir).unwrap();
    }
}
