use serde::{Deserialize, Serialize};
use chrono::Utc;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Page {
    pub id: String,
    pub name: String,
    pub title: String,
    pub journal_day: Option<i64>,
    pub created_at: String,
    pub updated_at: String,
}

impl Page {
    pub fn new(id: String, title: String) -> Self {
        let now = Utc::now().to_rfc3339();
        let name = Self::normalize_name(&title);
        Self {
            id,
            name,
            title,
            journal_day: None,
            created_at: now.clone(),
            updated_at: now,
        }
    }

    pub fn new_journal(id: String, title: String, journal_day: i64) -> Self {
        let now = Utc::now().to_rfc3339();
        let name = Self::normalize_name(&title);
        Self {
            id,
            name,
            title,
            journal_day: Some(journal_day),
            created_at: now.clone(),
            updated_at: now,
        }
    }

    pub fn normalize_name(title: &str) -> String {
        title
            .trim()
            .to_lowercase()
            .chars()
            .map(|c| {
                if c.is_alphanumeric() || c == '-' || c == '_' {
                    c
                } else {
                    '-'
                }
            })
            .collect::<String>()
            .split('-')
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("-")
    }
}

#[derive(Debug, Deserialize)]
pub struct CreatePageInput {
    pub title: String,
    pub journal_day: Option<i64>,
}
