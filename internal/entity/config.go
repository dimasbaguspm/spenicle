package entity

import "time"

type AppConfig struct {
	Addr    string
	DataDir string
	DBPath  string

	ArtifactDir       string
	ArtifactRetention time.Duration
	ArtifactMaxBytes  int64

	IconDir      string
	IconMaxBytes int64

	MailRetention time.Duration

	ImportMaxBytes    int64
	ImportMaxRows     int
	ImportCommitChunk int

	ExportDir        string
	ExportRetention  time.Duration
	ExportStaleAfter time.Duration

	AppSecret          string `validate:"required,min=16"`
	SnapToJSONAPIKey   string
	SnapToJSONEndpoint string
	SnapToJSONTimeout  time.Duration
	ECBEndpoint        string
	ECBTimeout         time.Duration
	PushTimeout        time.Duration
	OTLPEndpoint       string

	ServiceName string

	Timezone string

	ReadHeaderTimeout        time.Duration
	ReadTimeout              time.Duration
	WriteTimeout             time.Duration
	IdleTimeout              time.Duration
	ShutdownTimeout          time.Duration
	TelemetryShutdownTimeout time.Duration
	HealthTimeout            time.Duration
	WorkerInterval           time.Duration

	MaxBodyBytes int64

	DBMaxOpenConns int
	DBMaxIdleConns int
}

func (c AppConfig) Sealed() bool { return c.AppSecret != "" }
