package main

import (
	"testing"

	"github.com/hokita/eagle/internal/app"
)

func TestFixturesHaveTenCasesPerCallWithUniqueIDs(t *testing.T) {
	fx, err := loadFixtures()
	if err != nil {
		t.Fatalf("loadFixtures: %v", err)
	}
	for call, ids := range idsByCall(fx) {
		if len(ids) != casesPerCall {
			t.Errorf("%s has %d cases, want %d", call, len(ids), casesPerCall)
		}
		seen := map[string]bool{}
		for _, id := range ids {
			if id == "" || seen[id] {
				t.Errorf("%s has a blank or repeated id %q", call, id)
			}
			seen[id] = true
		}
	}
}

func TestFixtureTranscriptsAlternateAndRepliesEndOnTheLearner(t *testing.T) {
	fx, err := loadFixtures()
	if err != nil {
		t.Fatalf("loadFixtures: %v", err)
	}
	for _, c := range fx.CoachReply {
		assertAlternates(t, c.ID, c.Transcript)
		if last := c.Transcript[len(c.Transcript)-1]; last.Role != "user" {
			t.Errorf("coach reply %s ends on %q, want user", c.ID, last.Role)
		}
	}
	for _, c := range fx.Summary {
		assertAlternates(t, c.ID, c.Transcript)
	}
}

func assertAlternates(t *testing.T, id string, transcript []app.DiscussionMessage) {
	t.Helper()
	if len(transcript) == 0 {
		t.Errorf("%s has an empty transcript", id)
	}
	for i, m := range transcript {
		want := "user"
		if i%2 == 1 {
			want = "ai"
		}
		if m.Role != want || m.Text == "" {
			t.Errorf("%s message %d: role %q text %q, want role %q with text", id, i, m.Role, m.Text, want)
		}
	}
}

func idsByCall(fx fixtures) map[string][]string {
	return map[string][]string{
		callExplain:    collectIDs(fx.Explain, func(c explainCase) string { return c.ID }),
		callFollowUp:   collectIDs(fx.FollowUp, func(c followUpCase) string { return c.ID }),
		callWeakness:   collectIDs(fx.Weakness, func(c weaknessCase) string { return c.ID }),
		callCoachReply: collectIDs(fx.CoachReply, func(c coachReplyCase) string { return c.ID }),
		callSummary:    collectIDs(fx.Summary, func(c summaryCase) string { return c.ID }),
		callPhrase:     collectIDs(fx.Phrase, func(c phraseCase) string { return c.ID }),
	}
}

func collectIDs[T any](cases []T, id func(T) string) []string {
	ids := make([]string, 0, len(cases))
	for _, c := range cases {
		ids = append(ids, id(c))
	}
	return ids
}

func TestFirstKeepsTheFirstCasesOfEveryCall(t *testing.T) {
	fx, err := loadFixtures()
	if err != nil {
		t.Fatalf("loadFixtures: %v", err)
	}
	full := idsByCall(fx)
	for call, ids := range idsByCall(fx.first(5)) {
		if len(ids) != 5 {
			t.Errorf("%s has %d cases, want 5", call, len(ids))
			continue
		}
		for i, id := range ids {
			if id != full[call][i] {
				t.Errorf("%s case %d = %q, want %q", call, i, id, full[call][i])
			}
		}
	}
	for call, ids := range idsByCall(fx.first(casesPerCall + 5)) {
		if len(ids) != casesPerCall {
			t.Errorf("%s has %d cases past the end, want %d", call, len(ids), casesPerCall)
		}
	}
}
