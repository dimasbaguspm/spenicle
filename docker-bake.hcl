// docker buildx bake: one invocation, shared stages, the published targets.
//
// The Dockerfile's `gosrc`, `spa` and `runtime` stages are built once and reused, so
// publishing both targets costs what publishing one costs plus the copy layers.
variable "REGISTRY" {
  default = "ghcr.io"
}

variable "REPO" {
  default = "dimasbaguspm/spenicle"
}

variable "VERSION" {
  default = "dev"
}

variable "SHORT" {
  default = "dev"
}

variable "SHA7" {
  default = "dev"
}

target "common" {
  context   = "."
  platforms = ["linux/amd64", "linux/arm64"]
  args = {
    VERSION = "${VERSION}"
  }
  # The whole graph is cached in the Actions cache: go modules, the pnpm store, the apt layer
  # and every compiled layer. Without it each release rebuilt the toolchain from zero, which is
  # where a quarter of an hour went. `mode=max` keeps the intermediate stages too.
  cache-from = ["type=gha"]
  cache-to   = ["type=gha,mode=max"]
  attest     = ["type=provenance,mode=max", "type=sbom"]
}

# The whole product: API, worker and the embedded SPA.
target "latest" {
  inherits = ["common"]
  target   = "latest"
  tags = [
    "${REGISTRY}/${REPO}:${VERSION}",
    "${REGISTRY}/${REPO}:${SHORT}",
    "${REGISTRY}/${REPO}:sha-${SHA7}",
    "${REGISTRY}/${REPO}:latest",
  ]
  labels = {
    "org.opencontainers.image.version"  = "${VERSION}"
    "org.opencontainers.image.revision" = "${SHA7}"
  }
}

# The headless server: same processes, no SPA bytes.
target "server" {
  inherits = ["common"]
  target   = "server"
  tags = [
    "${REGISTRY}/${REPO}:server",
    "${REGISTRY}/${REPO}:sha-${SHA7}-server",
  ]
}

# `web` (the SPA on nginx) and `cli` (the binary with no supervisor) are still stages of the
# Dockerfile, and are built on request with `docker buildx bake --set group.default=web` or
# `--target cli`. They are not published per release: four images per tag is four times the push
# for two artifacts almost nobody pulls, and the ones who do can build them from the tag.

group "default" {
  targets = ["latest", "server"]
}
