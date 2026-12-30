# The mailbox: what the owner has to set up

Nothing here is switched on. `SERVER_IPV4` stands for the address of the server; the real one is never written into this repo.

## The rule that keeps the normal mail safe

The mailbox gets a name of its own: **`apply.atshack.com`**. Every line below starts with it or with something in front of it. **No line for `atshack.com` itself is added, changed or removed**: not its MX, not its SPF, not its `_dmarc`. Mail to `someone@atshack.com` keeps going where it goes today.

Before and after, run these three and compare. They have to be the same:

```
dig +short MX atshack.com;  dig +short TXT atshack.com;  dig +short TXT _dmarc.atshack.com
```

Check first that `apply.atshack.com` is not in use: `dig +short ANY apply.atshack.com` has to be empty. A CNAME there, or a `*.atshack.com` line, has to be looked at first.

## DNS lines

| Name | Type | Value | What for |
|---|---|---|---|
| `mx.apply.atshack.com` | A | `SERVER_IPV4` | the server that takes the mail. If the DNS is at Cloudflare: "DNS only", the orange cloud does not carry mail |
| `apply.atshack.com` | MX | `10 mx.apply.atshack.com.` | mail for customers' job addresses comes here |
| `apply.atshack.com` | TXT | `v=spf1 include:SPF_OF_THE_MAIL_SERVICE -all` | only the mail service may send in this name |
| `apply1._domainkey.apply.atshack.com` | CNAME or TXT | from the mail service's DKIM page | the signature under every forwarded mail |
| `_dmarc.apply.atshack.com` | TXT | `v=DMARC1; p=quarantine; adkim=r; aspf=r; rua=mailto:DMARC_REPORT_ADDRESS` | after two quiet weeks: `p=reject` |
| `bounce host, see below` | as the mail service says | | only if the service wants a return address of its own |

- Start with a short time to live (300 seconds), so an undo works within minutes.
- No AAAA line, unless the server really takes mail over IPv6.
- `DMARC_REPORT_ADDRESS` has to be an address under atshack.com, otherwise its domain has to allow it with a DNS line of its own.

## Ports

| Port | Direction | |
|---|---|---|
| **25 TCP** | in, from everywhere | the only port other mail servers use. Open it in the cloud's security list **and** in the server's own firewall |
| **587 TCP** | out, only to the mail service | with STARTTLS and a password |
| 53 | out | SPF, DKIM and DMARC of the senders |
| 25 out | stays closed | Oracle blocks it for newer accounts anyway, and we don't send directly |

The program itself listens on 2525 as a normal user; the container passes 25 on to it (`-p 25:2525`). Docker's own forwarding goes around some firewalls (ufw): test from outside that nothing else became reachable.

**Certificate:** a normal one for `mx.apply.atshack.com` (`MAIL_TLS_KEY`, `MAIL_TLS_CERT`). Without it mail still arrives, but it travels in the open.

## Sending: through a mail service

New servers have no good name with Gmail and others, and Oracle keeps port 25 shut. So the forwarded mail goes through a service: Oracle's own Email Delivery, or any other with SMTP on 587. What it has to be able to do, in this order:

1. Send as `jobmail@apply.atshack.com` (approved sender or domain).
2. DKIM with **our** domain (`d=apply.atshack.com`), not only with its own. Without that DMARC can fail.
3. **Leave the return address as it is** (`bounce.<number>@apply.atshack.com`), or tell us about bounces another way. This is how we learn that a customer's address is dead. **Many services replace it. Then a mail that is refused later is lost without a word to the customer.** Ask this before choosing.
4. A daily limit that fits. `outDay` in `src/mailbox.mjs` is 100 for everybody together; it has to be below the service's own limit.

The password belongs into a file on the server that only the mailbox may read. The code has no place for it yet: **the lock allows one exit, the test server on the same machine**, and that is taken out in a change of its own.

## What forwarding does to SPF, DKIM and DMARC

A mail that is passed on untouched breaks: SPF fails, because it now comes from us and not from the employer. The employer's DKIM signature often breaks too. With `p=reject` at the employer, Gmail then throws the interview invitation away.

So we don't pass it on untouched:

| | What we do | What the customer's provider sees |
|---|---|---|
| Sender | `"Harbor Hiring via ATSHack" <jobmail@apply.atshack.com>` | our name |
| Reply | Reply-To is the employer | an answer goes to the employer, from the customer's own address |
| SPF | the return address is ours | passes for us |
| DKIM | the employer's signature comes off, ours goes on | passes for us |
| DMARC | From, SPF and DKIM are all the same domain | passes |

**The price:** what we forward counts as ours. If we forward junk, our name suffers. That is why a sender nobody stands behind (no valid signature and no SPF, or a failed DMARC) is refused at the door, and why every address has a limit. Where somebody else sends in a company's name, the customer reads it: `"Harbor Hiring (sent by evil.com) via ATSHack"`.

This also means that a few small employers with broken mail settings get an error and have to write to the customer directly. Not known how many; watch the refused ones in the first weeks.

## Limits, and what is kept

| | |
|---|---|
| Size | 10 MB in. Over about 2 MB the words go on without the attachments, with a line that says so |
| Per sending machine | 5 connections at a time, 300 mails an hour, then "come back later" |
| Per customer | 100 mails a day in, 40 a day out, so one flooded address does not use up the day of the others |
| Built to hurt | more than 200 parts, 10 signatures, 1,000 head lines or 30 stations: refused |

| | Kept |
|---|---|
| A code | until the page took it, 1 minute at most; otherwise it goes to the customer. Never written into a log or a job |
| A code nobody asked for yet | 30 seconds, then it goes to the customer |
| A normal mail | until the customer's provider or the mail service took it, normally a few seconds. Then the text is deleted |
| A mail that can't be delivered now | encrypted, up to 4 days of tries |
| A refused mail | encrypted, 7 days. The customer sees on their page who sent it and when |
| Sender's domain and time | 7 days (14 for a mail that failed) |
| "Delete everything" | address, own mail address and all mails at once. New mail to it is refused |

Customers' names, their addresses and all texts are encrypted or not in the file at all. The key is not the runner's.

## Go live, in this order

1. Take the lock on the exit out, in a reviewed change of its own; add the service's password file.
2. Mail service: approve the domain, get its SPF and DKIM values.
3. DNS: first A, SPF, DKIM, DMARC. **The MX line last.** Until it is there, no mail comes.
4. Certificate, port 25, start. From another mail account write to one test address of our own. Look at the source of what arrives: `spf=pass`, `dkim=pass`, `dmarc=pass`.
5. Send one to `someone@atshack.com` as well: it has to arrive where it always did.
6. One of us uses the address for a week, then the first customers.

## Undo

- **At once:** `server.sh halt`. Senders are asked to come back later and try again for days, so nothing is lost.
- **For good:** delete the MX line, wait a day, stop the mailbox, close port 25, then delete the other lines.
- **Careful:** an address that a customer gave to an employer keeps getting mail for months. After an undo those mails bounce. Tell the customers first, and let the mailbox forward for at least 60 days longer than the last application.
