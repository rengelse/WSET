"""Conservative credential patterns and binary signatures, never return matched text in reports."""
import re

# Config assignments (PHP/JSON/JS/env), not arbitrary hex hashes or public identifiers.
KEY = r'(?:api[_-]?key|apikey|read[_-]?(?:token|key)|admin[_-]?token|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|database[_-]?(?:password|url)|db[_-]?(?:password|pass|url)|smtp[_-]?(?:password|pass)|sftp[_-]?(?:password|pass)|ftp[_-]?(?:password|pass)|secret[_-]?key|password|secret|authorization)'
ASSIGN = re.compile(r'''(?ix)(?<![\w-])(?:[A-Z0-9]+[_-])*'''+KEY+r'''["']?\s*(?:=>|:|=)\s*(?:"([^"\r\n]{8,512})"|'([^'\r\n]{8,512})'|([^\s#;,'"{}]{8,512})(?=\s*(?:\#|$)))''',re.M)
PLACEHOLDER = re.compile(r'(?i)^(?:change.?me|replace.?me|your[-_ ]|example|dummy|placeholder|test[-_]|<|\$|\{|\*+|redacted|not.?set|none$|null$|true$|false$|[xX]{8,}$|getenv\(|process\.env\.|os\.environ|env\(|undefined$)')
PATTERNS = {
 'OPENAI_KEY':r'\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{24,}\b',
 'GITHUB_TOKEN':r'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b',
 'AWS_ACCESS_KEY':r'\b(?:AKIA|ASIA)[A-Z0-9]{16}\b',
 'STRIPE_SECRET':r'\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b',
 'SLACK_TOKEN':r'\bxox[baprs]-[A-Za-z0-9-]{20,}\b',
 'GOOGLE_API_KEY':r'\bAIza[A-Za-z0-9_-]{35}\b', # some browser keys intentionally public; review
 'JWT_TOKEN':r'\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{12,}\b',
 'CREDENTIAL_URL':r'(?i)\b(?:https?|mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis|s?ftp|amqps?)://[^\s/:@"\']{1,128}:[^\s/@"\']{4,256}@',
 'BEARER_LITERAL':r'(?i)\bBearer[ \t]+[A-Za-z0-9_.~+/=-]{24,}',
 'PRIVATE_KEY':r'-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----',
}
PATTERNS={k:re.compile(v) for k,v in PATTERNS.items()}

def assigned_values(text):
    for m in ASSIGN.finditer(text):
        value=next(v for v in m.groups() if v is not None)
        if not PLACEHOLDER.search(value) and not re.fullmatch(r'\w+\([^)]*\)',value):
            yield m.start(),value

def secret_matches(text):
    for k,p in PATTERNS.items():
        for m in p.finditer(text):yield k,m.start(),m.group(), 'high' if k in ('GOOGLE_API_KEY','JWT_TOKEN','BEARER_LITERAL') else 'critical'
    for pos,val in assigned_values(text):yield 'LITERAL_CREDENTIAL',pos,val,'high'

def signature(data):
    if data.startswith(b'SQLite format 3\x00'):return 'SQLITE_CONTENT'
    if data.startswith((b'PK\x03\x04',b'PK\x05\x06',b'PK\x07\x08',b'7z\xbc\xaf\x27\x1c',b'Rar!\x1a\x07')):return 'ARCHIVE_CONTENT'
    return None
