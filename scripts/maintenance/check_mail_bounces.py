import email
import imaplib
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]


def env_value(name: str) -> str:
    for line in (PROJECT_ROOT / '.env').read_text(encoding='utf-8').splitlines():
        if line.startswith(name + '='):
            return line.split('=', 1)[1].strip().strip('"')
    raise RuntimeError(f'Missing {name}')


with imaplib.IMAP4_SSL(env_value('MAIL_HOST'), 993, timeout=15) as mailbox:
    mailbox.login(env_value('MAIL_USERNAME'), env_value('MAIL_PASSWORD'))
    mailbox.select('INBOX', readonly=True)
    status, data = mailbox.search(None, 'FROM', 'Mailer-Daemon')
    if status != 'OK':
        raise RuntimeError('Unable to search mailbox')
    ids = data[0].split()[-4:]
    print(f'Bounce messages found: {len(data[0].split())}')
    for message_id in ids:
        status, fetched = mailbox.fetch(message_id, '(BODY.PEEK[HEADER.FIELDS (DATE SUBJECT)])')
        if status == 'OK' and fetched and fetched[0]:
            headers = email.message_from_bytes(fetched[0][1])
            print(f"{headers.get('Date', '?')} | {headers.get('Subject', '?')}")
    if ids:
        status, fetched = mailbox.fetch(ids[-1], '(BODY.PEEK[])')
        if status == 'OK' and fetched and fetched[0]:
            for line in fetched[0][1].decode(errors='replace').splitlines():
                if any(term in line for term in ('550-5.7.', '550 5.7.', 'DKIM =', 'SPF [')):
                    print(line.strip()[:250])
