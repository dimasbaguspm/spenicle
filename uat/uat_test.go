package uat_test

import (
	"testing"

	"github.com/cucumber/godog"

	"github.com/dimasbaguspm/spenicle/uat"
)

func TestFeatures(t *testing.T) {
	suite := godog.TestSuite{
		Name: "spenicle",
		ScenarioInitializer: func(sc *godog.ScenarioContext) {
			uat.InitializeScenario(sc, uat.Options{
				RatesEndpoint:        endpoint(mockRates),
				RatesDownEndpoint:    endpoint(mockRatesDown),
				RatesBrokenEndpoint:  endpoint(mockRatesBroken),
				SnapEndpoint:         endpoint(mockSnaps),
				SnapDownEndpoint:     endpoint(mockSnapsDown),
				SnapBrokenEndpoint:   endpoint(mockSnapsBroken),
				GoogleTokenEndpoint:  endpoint("/oauth/token"),
				GoogleRevokeEndpoint: endpoint("/oauth/revoke"),
			})
		},
		Options: &godog.Options{
			// four scenarios at a time: each world owns its temp dir, its database and its
			// server, so the only thing they share is the mock container, which only reads
			Concurrency: 4,
			Format:      "pretty",
			Paths:       []string{"features"},
			TestingT:    t,
			Strict:      true,
		},
	}

	if suite.Run() != 0 {
		t.Fatal("feature suite failed")
	}
}
