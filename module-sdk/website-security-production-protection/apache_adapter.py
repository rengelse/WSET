"""Optional Apache 2.4 website policy adapter; no hosting administration."""
import re

BEGIN='# BEGIN WSPP MANAGED SERVER POLICY v1'
END='# END WSPP MANAGED SERVER POLICY v1'
# No mod_rewrite/mod_headers fallbacks: if unavailable the host must reject the
# configuration rather than silently omit security controls. Deploy on staging first.
BASE_RULES=r'''Options -Indexes
RewriteEngine On
# Private directories and hidden paths. Allow ACME /.well-known/ challenges.
RewriteRule "(^|/)(app|storage|config|project|server|vendor|node_modules|imports|backups?|logs|cbpm-private|assistant-private-staging|private-metadata|secrets|databases?|private|reports)(/|$)" - [F,END,NC]
RewriteRule "(^|/)\.(?!well-known(?:/|$))" - [F,END,NC]
<FilesMatch "(?i)(^\.(?!well-known$)|^(?:website\.json|config(?:\.local)?\.php|analytics-config\.php|config\.json|settings\.local\.json|credentials\.json|auth\.json|secrets\.json|composer\.(?:json|lock)|package(?:-lock)?\.json|module\.json|id_rsa|id_ed25519|private-payload\.php|cbpm-private-init\.php|wp-config\.php|cbpm-publication-manifest\.json|wset-publication-manifest\.json|publication-manifest\.json|wset-structured-webroot-v1\.json|[^/]*files-to-remove\.txt)$|\.(?:sqlite(?:3)?(?:-wal|-shm)?|db(?:-wal|-shm)?|sql|pem|key|p12|pfx|zip|tar|7z|rar|tgz|bak|old|dump|log|bkp|backup|jks|keystore|kdbx|swp|map)$|~$)">
    Require all denied
</FilesMatch>
Header always setifempty X-Content-Type-Options "nosniff"
Header always setifempty Referrer-Policy "strict-origin-when-cross-origin"
Header always setifempty X-Frame-Options "SAMEORIGIN"
'''
CSP_REPORT="default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
class HardeningError(ValueError):pass

def apache_policy(*,hsts=False,csp_report_only=False):
    """Fixed rules; no arbitrary interpolation of untrusted config or URL values."""
    if type(hsts) is not bool or type(csp_report_only) is not bool:raise HardeningError('Policyflagg må være boolske')
    text=BEGIN+'\n'+BASE_RULES
    if hsts:text+='Header always setifempty Strict-Transport-Security "max-age=86400"\n'
    if csp_report_only:text+='Header always setifempty Content-Security-Policy-Report-Only "'+CSP_REPORT+'"\n'
    return text+END+'\n'

KNOWN_POLICIES={apache_policy(hsts=h,csp_report_only=c) for h in (False,True) for c in (False,True)}
def strip_managed(text):
    if BEGIN not in text and END not in text:return text
    if text.count(BEGIN)!=1 or text.count(END)!=1:raise HardeningError('Ukjent eller duplisert WSPP-regelblokk')
    start=text.index(BEGIN);end=text.index(END)+len(END)
    if start and text[start-1]!='\n':raise HardeningError('Ugyldig WSPP-regelblokk')
    if end<len(text) and text[end]!='\n':raise HardeningError('Ugyldig WSPP-regelblokk')
    block=text[start:end]+'\n'
    if block not in KNOWN_POLICIES:raise HardeningError('Endret WSPP-regelblokk må vurderes manuelt')
    return text[:start]+text[end+1:]

def simple_rules(text,root=False):
    # Unknown directives, nested blocks, rewrites, auth, headers etc require review.
    if root:text=strip_managed(text)
    for line in text.splitlines():
        line=line.strip()
        if '\\' in line or any(ord(c)<32 and c!='\t' for c in line):return False
        if not line or line.startswith('#'):continue
        if not re.fullmatch(r'Options\s+-Indexes',line,re.I):return False
    return True

