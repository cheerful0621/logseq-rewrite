use crate::domain::ref_model::ExtractedRefs;
use once_cell::sync::Lazy;
use regex::Regex;

static BLOCK_REF_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"\(\(([a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12})\)\)").unwrap()
});

static PAGE_REF_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"\[\[([^\[\]]+)\]\]").unwrap()
});

static TAG_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"#([a-zA-Z][a-zA-Z0-9_-]*)").unwrap()
});

pub fn extract_refs(content: &str) -> ExtractedRefs {
    let block_refs = BLOCK_REF_RE
        .captures_iter(content)
        .map(|c| c.get(1).unwrap().as_str().to_lowercase())
        .collect();

    let page_refs: Vec<String> = PAGE_REF_RE
        .captures_iter(content)
        .map(|c| {
            let name = c.get(1).unwrap().as_str();
            crate::domain::page::Page::normalize_name(name)
        })
        .collect();

    let tags = TAG_RE
        .captures_iter(content)
        .map(|c| c.get(1).unwrap().as_str().to_lowercase())
        .collect();

    ExtractedRefs {
        block_refs,
        page_refs,
        tags,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_block_refs() {
        let content = "Hello ((550e8400-e29b-41d4-a716-446655440000)) world";
        let refs = extract_refs(content);
        assert_eq!(refs.block_refs.len(), 1);
        assert_eq!(refs.block_refs[0], "550e8400-e29b-41d4-a716-446655440000");
    }

    #[test]
    fn test_extract_page_refs() {
        let content = "See [[Another Page]] and [[Journal 2024-01-01]]";
        let refs = extract_refs(content);
        assert!(refs.page_refs.contains(&"another-page".to_string()));
        assert!(refs.page_refs.contains(&"journal-2024-01-01".to_string()));
    }

    #[test]
    fn test_extract_tags() {
        let content = "This is a #todo item with #urgent-priority #work_homework";
        let refs = extract_refs(content);
        assert!(refs.tags.contains(&"todo".to_string()));
        assert!(refs.tags.contains(&"urgent".to_string()));
        assert!(refs.tags.contains(&"work_homework".to_string()));
    }

    #[test]
    fn test_normalize_page_name() {
        assert_eq!(crate::domain::page::Page::normalize_name("Hello World"), "hello-world");
        assert_eq!(crate::domain::page::Page::normalize_name("Journal 2024-01-01"), "journal-2024-01-01");
        assert_eq!(crate::domain::page::Page::normalize_name("  Test  "), "test");
    }
}
