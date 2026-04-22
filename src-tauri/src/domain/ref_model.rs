use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum RefType {
    Block,
    Page,
    Tag,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractedRefs {
    pub block_refs: Vec<String>,
    pub page_refs: Vec<String>,
    pub tags: Vec<String>,
}

impl ExtractedRefs {
    pub fn empty() -> Self {
        Self {
            block_refs: Vec::new(),
            page_refs: Vec::new(),
            tags: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BacklinkItem {
    pub block_id: String,
    pub content: String,
    pub source_page: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub block_id: String,
    pub content: String,
    pub page_id: String,
    pub page_title: String,
}
