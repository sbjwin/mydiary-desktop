use std::path::PathBuf;

use serde::Serialize;
use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime};
use typst::layout::PagedDocument;
use typst::syntax::{FileId, Source, VirtualPath};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, World};
use typst_pdf::PdfOptions;

static FONT_REGULAR_BYTES: &[u8] = include_bytes!(env!("MYDIARY_FONT_REGULAR"));
static FONT_BOLD_BYTES: &[u8] = include_bytes!(env!("MYDIARY_FONT_BOLD"));

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PocPdfResult {
    pub success: bool,
    pub page_count: usize,
    pub byte_len: usize,
    pub has_pdf_header: bool,
}

/// Pretendard OTF에 없는 이모지 글리프(□ 깨짐 원인)를 안전한 텍스트/기호로 치환합니다.
pub fn sanitize_for_typst_pdf(input: &str) -> String {
    let replaced = input.replace('☕', "[점심]");
    let mut out = String::with_capacity(replaced.len());
    for ch in replaced.chars() {
        let code = ch as u32;
        if (0x1F000..=0x1FFFF).contains(&code) || code == 0xFE0F || code == 0xFE0E || code == 0x200D
        {
            continue;
        }
        out.push(ch);
    }
    out
}

fn escape_typst_string_literal(input: &str) -> String {
    let clean = sanitize_for_typst_pdf(input);
    let mut escaped = String::with_capacity(clean.len() + 8);
    for ch in clean.chars() {
        match ch {
            '\\' => escaped.push_str("\\\\"),
            '"' => escaped.push_str("\\\""),
            '\r' => {}
            '\n' => escaped.push_str("\\n"),
            _ => escaped.push(ch),
        }
    }
    escaped
}

struct InMemoryTypstWorld {
    library: LazyHash<Library>,
    book: LazyHash<FontBook>,
    fonts: Vec<Font>,
    source: Source,
}

impl InMemoryTypstWorld {
    fn new(typst_source: String) -> Self {
        let mut fonts = Vec::new();
        fonts.extend(Font::iter(Bytes::new(FONT_REGULAR_BYTES)));
        fonts.extend(Font::iter(Bytes::new(FONT_BOLD_BYTES)));

        let book = FontBook::from_fonts(&fonts);
        let library = Library::default();
        let file_id = FileId::new(None, VirtualPath::new("weekly_report_poc.typ"));
        let source = Source::new(file_id, typst_source);

        Self {
            library: LazyHash::new(library),
            book: LazyHash::new(book),
            fonts,
            source,
        }
    }
}

impl World for InMemoryTypstWorld {
    fn library(&self) -> &LazyHash<Library> {
        &self.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        &self.book
    }

    fn main(&self) -> FileId {
        self.source.id()
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.source.id() {
            Ok(self.source.clone())
        } else {
            Err(FileError::NotFound(PathBuf::from("source not found")))
        }
    }

    fn file(&self, _id: FileId) -> FileResult<Bytes> {
        Err(FileError::NotFound(PathBuf::from("file not found")))
    }

    fn font(&self, index: usize) -> Option<Font> {
        self.fonts.get(index).cloned()
    }

    fn today(&self, _offset: Option<i64>) -> Option<Datetime> {
        Datetime::from_ymd(2026, 12, 14)
    }
}

pub fn render_poc_weekly_pdf(
    teacher_name: &str,
    sample_note: &str,
) -> Result<(Vec<u8>, usize), String> {
    let safe_teacher = escape_typst_string_literal(teacher_name);
    let safe_note = escape_typst_string_literal(sample_note);

    let typst_src = format!(
        r##"
#set page(paper: "a4", margin: (top: 10mm, bottom: 10mm, left: 10mm, right: 10mm))
#set text(font: "Pretendard", size: 9pt, lang: "ko")

#let teacher = "{safe_teacher}"
#let note = "{safe_note}"

#align(center)[
  #text(size: 14pt, weight: "bold")[2026년 12월 14일 주간의 #teacher 업무 보고서 (Typst PoC)]
]

#v(4mm)

#table(
  columns: (14%, 14%, 14%, 14%, 14%, 14%, 16%),
  stroke: 0.6pt + rgb("#475569"),
  inset: 4pt,
  [*시간*], [*월*], [*화*], [*수*], [*목*], [*금*], [*토*],
  [10:00], [김민준\ 초등 수학], [], [김민준\ 초등 수학], [], [], [최수아\ 독서 토론],
  [12:00], table.cell(colspan: 6, fill: rgb("#FEF9C3"))[#align(center)[*☕ 12:00 ~ 13:00 점심 및 이동 시간*]],
  [14:00], [], [이서윤\ 중등 영어], [], [이서윤\ 중등 영어], [박도현\ 사고력 수학], [],
)

#v(4mm)

#block(
  width: 100%,
  inset: 8pt,
  stroke: 0.6pt + rgb("#CBD5E1"),
  fill: rgb("#F8FAFC"),
)[
  *■ 주요 특이사항*: #note
]
"##
    );

    let sanitized_src = sanitize_for_typst_pdf(&typst_src);
    let world = InMemoryTypstWorld::new(sanitized_src);
    let compilation = typst::compile::<PagedDocument>(&world);

    let doc = compilation.output.map_err(|errors| {
        errors
            .iter()
            .map(|e| e.message.to_string())
            .collect::<Vec<_>>()
            .join("; ")
    })?;

    let page_count = doc.pages.len();
    let pdf_bytes = typst_pdf::pdf(&doc, &PdfOptions::default()).map_err(|errors| {
        errors
            .iter()
            .map(|e| e.message.to_string())
            .collect::<Vec<_>>()
            .join("; ")
    })?;

    Ok((pdf_bytes, page_count))
}

#[tauri::command]
pub fn poc_render_pdf(teacher_name: String, sample_note: String) -> Result<PocPdfResult, String> {
    let (bytes, page_count) = render_poc_weekly_pdf(&teacher_name, &sample_note)?;
    let has_pdf_header = bytes.starts_with(b"%PDF-");
    Ok(PocPdfResult {
        success: true,
        page_count,
        byte_len: bytes.len(),
        has_pdf_header,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_replaces_coffee_emoji_and_strips_unsupported_emojis() {
        let raw = "☕ 12:00 ~ 13:00 점심 및 이동 시간 🎉🚀 ■ 참고 #1 $test <tag>";
        let cleaned = sanitize_for_typst_pdf(raw);
        assert!(cleaned.contains("[점심]"));
        assert!(!cleaned.contains('☕'));
        assert!(!cleaned.contains('🎉'));
        assert!(!cleaned.contains('🚀'));
        assert!(cleaned.contains('■'));
    }

    #[test]
    fn typst_renders_korean_and_special_chars_into_single_a4_pdf() {
        let (bytes, page_count) = render_poc_weekly_pdf(
            "성백진",
            "▶ 개학 후 시간변동 체크 #1 $100 @김민준 <확인> & 🎉 완료",
        )
        .expect("Typst PoC PDF generation should succeed");

        assert_eq!(page_count, 1);
        assert!(bytes.starts_with(b"%PDF-"));
        assert!(bytes.len() > 1000);
    }
}
