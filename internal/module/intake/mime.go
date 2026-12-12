package intake

import (
	"bytes"
	"encoding/base64"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"mime/quotedprintable"
	"net/mail"
	"net/textproto"
	"strings"

	"golang.org/x/net/html"
)

const (
	maxBodyRunes       = 16 << 10
	maxAttachmentBytes = 12 << 20
	maxAttachmentCount = 8
	textPartHeadroom   = 4
	maxPartDepth       = 8
)

type attachment struct {
	Filename    string
	ContentType string
	Bytes       []byte
}

type parsedMail struct {
	Body        string
	Attachments []attachment
}

// parseMail reads one RFC 5322 message once for both things intake needs: the words a
// human reads and the document a receipt arrives as. A text/plain part wins; an HTML-only
// mail is reduced to its text rather than dropped.
func parseMail(raw []byte) parsedMail {
	message, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		return parsedMail{}
	}

	found := &parts{}
	found.walk(textproto.MIMEHeader(message.Header), message.Body, 0)

	body := found.plain
	if body == "" {
		body = found.html
	}

	return parsedMail{Body: clipBody(body), Attachments: found.attachments}
}

type parts struct {
	plain       string
	html        string
	attachments []attachment
}

func (p *parts) walk(header textproto.MIMEHeader, body io.Reader, depth int) {
	if depth > maxPartDepth {
		return
	}

	mediaType, params, _ := mime.ParseMediaType(header.Get("Content-Type"))

	switch {
	case strings.HasPrefix(mediaType, "multipart/"):
		p.multipart(body, params["boundary"], depth)
	case mediaType == "text/plain" && p.plain == "":
		p.plain = decodeText(body, header.Get("Content-Transfer-Encoding"))
	case mediaType == "text/html" && p.html == "":
		p.html = htmlText(decodeText(body, header.Get("Content-Transfer-Encoding")))
	case isAttachment(header, mediaType):
		p.attachment(header, body, mediaType)
	}
}

func (p *parts) multipart(body io.Reader, boundary string, depth int) {
	if boundary == "" {
		return
	}

	reader := multipart.NewReader(body, boundary)

	for {
		part, err := reader.NextPart()
		if errors.Is(err, io.EOF) {
			return
		}

		if err != nil {
			return
		}

		p.walk(part.Header, part, depth+1)
	}
}

func (p *parts) attachment(header textproto.MIMEHeader, body io.Reader, mediaType string) {
	if len(p.attachments) >= maxAttachmentCount {
		return
	}

	disposition, dispositionParams, _ := mime.ParseMediaType(
		header.Get("Content-Disposition"))
	_, typeParams, _ := mime.ParseMediaType(header.Get("Content-Type"))

	filename := firstNonEmpty(dispositionParams["filename"], typeParams["name"])
	if filename == "" {
		filename = "attachment"
	}

	decoded, err := io.ReadAll(io.LimitReader(
		decodeReader(body, header.Get("Content-Transfer-Encoding")),
		maxAttachmentBytes+1))
	if err != nil || len(decoded) == 0 || len(decoded) > maxAttachmentBytes {
		return
	}

	if disposition == "" && mediaType == "" {
		return
	}

	p.attachments = append(p.attachments, attachment{
		Filename: filename, ContentType: mediaType, Bytes: decoded,
	})
}

// decodeText reads one text part as UTF-8 text, capped, with its transfer encoding undone.
func decodeText(body io.Reader, encoding string) string {
	decoded, err := io.ReadAll(io.LimitReader(decodeReader(body, encoding),
		maxBodyRunes*textPartHeadroom))
	if err != nil {
		return ""
	}

	return strings.TrimSpace(string(decoded))
}

func decodeReader(body io.Reader, encoding string) io.Reader {
	switch strings.ToLower(strings.TrimSpace(encoding)) {
	case "base64":
		return base64.NewDecoder(base64.StdEncoding, body)
	case "quoted-printable":
		return quotedprintable.NewReader(body)
	default:
		return body
	}
}

func isAttachment(header textproto.MIMEHeader, mediaType string) bool {
	if strings.HasPrefix(mediaType, "multipart/") || strings.HasPrefix(mediaType, "text/") {
		return false
	}

	disposition, params, _ := mime.ParseMediaType(header.Get("Content-Disposition"))
	if disposition == "attachment" {
		return true
	}

	return params["filename"] != ""
}

// htmlText keeps the words of an HTML body: scripts and styles are not words, and every
// element boundary is worth a space so two sentences never fuse.
func htmlText(source string) string {
	if strings.TrimSpace(source) == "" {
		return ""
	}

	tokenizer := html.NewTokenizer(strings.NewReader(source))

	var out strings.Builder

	skip := 0

	for {
		kind := tokenizer.Next()
		if kind == html.ErrorToken {
			return strings.TrimSpace(out.String())
		}

		token := tokenizer.Token()

		if kind == html.TextToken {
			if skip == 0 {
				out.WriteString(token.Data)
				out.WriteByte(' ')
			}

			continue
		}

		if !isTag(kind) {
			continue
		}

		if token.Data != "script" && token.Data != "style" {
			out.WriteByte(' ')

			continue
		}

		if kind == html.StartTagToken {
			skip++
		} else if kind == html.EndTagToken && skip > 0 {
			skip--
		}
	}
}

func isTag(kind html.TokenType) bool {
	return kind == html.StartTagToken || kind == html.EndTagToken ||
		kind == html.SelfClosingTagToken
}

// clipBody turns the raw part into the capped text one row carries, cut on a rune boundary
// so a non-ASCII sentence never ends in half a letter.
func clipBody(text string) string {
	runes := []rune(strings.TrimSpace(text))

	if len(runes) <= maxBodyRunes {
		return string(runes)
	}

	return string(runes[:maxBodyRunes])
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if trimmed := strings.TrimSpace(value); trimmed != "" {
			return trimmed
		}
	}

	return ""
}
