use serde::{Deserialize, Serialize};
use chrono::Utc;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum BlockFormat {
    Markdown,
    Org,
}

impl Default for BlockFormat {
    fn default() -> Self {
        BlockFormat::Markdown
    }
}

impl From<&str> for BlockFormat {
    fn from(s: &str) -> Self {
        match s.to_lowercase().as_str() {
            "org" => BlockFormat::Org,
            _ => BlockFormat::Markdown,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Block {
    pub id: String,
    pub parent_id: Option<String>,
    pub page_id: String,
    pub content: String,
    pub format: String,
    pub order_key: String,
    pub collapsed: bool,
    pub created_at: String,
    pub updated_at: String,
}

impl Block {
    pub fn new(id: String, page_id: String, content: String) -> Self {
        let now = Utc::now().to_rfc3339();
        Self {
            id,
            parent_id: None,
            page_id,
            content,
            format: "markdown".to_string(),
            order_key: "a".to_string(),
            collapsed: false,
            created_at: now.clone(),
            updated_at: now,
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct CreateBlockInput {
    pub parent_id: Option<String>,
    pub page_id: String,
    pub content: String,
    pub format: Option<BlockFormat>,
    pub after_order_key: Option<String>,
    #[serde(default = "default_as_sibling")]
    pub as_sibling: bool,
}

fn default_as_sibling() -> bool {
    true
}

#[derive(Debug, Deserialize)]
pub struct UpdateBlockInput {
    pub id: String,
    pub content: Option<String>,
    pub collapsed: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct MoveBlockInput {
    pub block_id: String,
    pub new_parent_id: Option<String>,
    pub after_order_key: Option<String>,
    #[serde(default = "default_as_sibling")]
    pub as_sibling: bool,
}
