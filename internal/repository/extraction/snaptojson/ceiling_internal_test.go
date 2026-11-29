package snaptojson

import "testing"

func TestArtifactCeilingHoldsToTheVendor(t *testing.T) {
	cases := map[string]struct {
		configured int64
		want       int64
	}{
		"unset takes the vendor's ceiling": {configured: 0, want: 10 << 20},
		"a smaller limit wins":             {configured: 2 << 20, want: 2 << 20},
		"a larger limit is refused":        {configured: 20 << 20, want: 10 << 20},
	}

	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			if got := artifactCeiling(testCase.configured); got != testCase.want {
				t.Fatalf("artifactCeiling(%d) = %d, want %d", testCase.configured, got, testCase.want)
			}
		})
	}
}
