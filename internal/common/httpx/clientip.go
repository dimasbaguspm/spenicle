package httpx

import (
	"fmt"
	"net"
	"net/http"
	"strings"
)

// IPResolver answers the client address a request came from. Forwarded headers are trusted only
// when the peer is one of the configured proxies, so a direct client cannot spoof its address.
type IPResolver struct {
	trusted []*net.IPNet
}

func NewIPResolver(cidrs []string) (*IPResolver, error) {
	resolver := &IPResolver{trusted: make([]*net.IPNet, 0, len(cidrs))}

	for _, cidr := range cidrs {
		_, network, err := net.ParseCIDR(cidr)
		if err != nil {
			return nil, fmt.Errorf("trusted proxy %q: %w", cidr, err)
		}

		resolver.trusted = append(resolver.trusted, network)
	}

	return resolver, nil
}

// RemoteIP is the peer address without its port, which is what a direct connection has.
func RemoteIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return strings.TrimSpace(r.RemoteAddr)
	}

	return host
}

func (p *IPResolver) ClientIP(r *http.Request) string {
	remote := RemoteIP(r)
	if p == nil || !p.isTrusted(remote) {
		return remote
	}

	forwarded := r.Header.Get("X-Forwarded-For")
	if strings.TrimSpace(forwarded) == "" {
		return remote
	}

	candidate := remote
	parts := strings.Split(forwarded, ",")

	for index := len(parts) - 1; index >= 0; index-- {
		ip := net.ParseIP(strings.TrimSpace(parts[index]))
		if ip == nil {
			return remote
		}

		candidate = ip.String()

		if !p.isTrusted(candidate) {
			return candidate
		}
	}

	return candidate
}

func (p *IPResolver) isTrusted(raw string) bool {
	ip := net.ParseIP(strings.TrimSpace(raw))
	if ip == nil {
		return false
	}

	for _, network := range p.trusted {
		if network.Contains(ip) {
			return true
		}
	}

	return false
}
