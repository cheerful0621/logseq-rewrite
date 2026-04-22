use once_cell::sync::Lazy;
use regex::Regex;

static AFTER_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"^(.+?)([^a-z]|$)").unwrap()
});

static LAST_CHAR_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"^(.+)(.)$").unwrap()
});

pub fn gen_key(after: &str, before: &str) -> String {
    if after.is_empty() {
        if before.is_empty() {
            return "a".to_string();
        }
        return first_key_for(before);
    }
    if before.is_empty() {
        return next_sibling(after);
    }

    let after_bytes = after.as_bytes();
    let before_bytes = before.as_bytes();

    let min_len = after_bytes.len().min(before_bytes.len());
    let mut i = 0;
    while i < min_len && after_bytes[i] == before_bytes[i] {
        i += 1;
    }

    if i < min_len {
        let after_char = after_bytes[i];
        let before_char = before_bytes[i];
        if before_char > after_char + 1 {
            return format!("{}a", &after[..i]);
        }
        if i + 1 < after.len() {
            return format!("{}a{}", &after[..i], &after[i + 1..]);
        }
    }

    if i < after.len() {
        format!("{}a{}", &after[..i], &after[i + 1..])
    } else {
        format!("{}a", after)
    }
}

pub fn next_sibling(key: &str) -> String {
    if key.is_empty() {
        return "a".to_string();
    }

    if let Some(caps) = LAST_CHAR_RE.captures(key) {
        let prefix = caps.get(1).map(|m| m.as_str()).unwrap_or("");
        let last = caps.get(2).map(|m| m.as_str()).unwrap_or("");
        let ch = last.chars().next().unwrap();
        if ch < 'z' {
            return format!("{}{}", prefix, (ch as u8 + 1) as char);
        }
    }

    format!("{}a", key)
}

fn first_key_for(s: &str) -> String {
    if s.is_empty() {
        return "a".to_string();
    }
    if let Some(caps) = LAST_CHAR_RE.captures(s) {
        let prefix = caps.get(1).map(|m| m.as_str()).unwrap_or("");
        let last = caps.get(2).map(|m| m.as_str()).unwrap_or("");
        let ch = last.chars().next().unwrap();
        if ch > 'a' {
            let mid = ((ch as u8 + b'a') / 2) as char;
            if mid > 'a' {
                return format!("{}{}", prefix, mid);
            }
        }
        return format!("{}a{}", prefix, last);
    }
    format!("a{}", s)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_next_sibling() {
        assert_eq!(next_sibling("a"), "b");
        assert_eq!(next_sibling("z"), "za");
        assert_eq!(next_sibling("az"), "b");
        assert_eq!(next_sibling(""), "a");
    }

    #[test]
    fn test_gen_key() {
        assert_eq!(gen_key("a", "b"), "a0");
        assert_eq!(gen_key("", "b"), "a");
        assert_eq!(gen_key("", ""), "a");
    }
}
