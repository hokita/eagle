package main

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"fmt"

	"github.com/hokita/eagle/internal/app"
)

//go:embed fixtures.json
var fixturesJSON []byte

const casesPerCall = 10

const (
	callExplain    = "explain"
	callFollowUp   = "follow_up"
	callWeakness   = "weakness"
	callCoachReply = "coach_reply"
	callSummary    = "summary"
	callPhrase     = "phrase"
)

type explainCase struct {
	ID            string `json:"id"`
	Japanese      string `json:"japanese"`
	CorrectAnswer string `json:"correct_answer"`
	UserAnswer    string `json:"user_answer"`
	Language      string `json:"language"`
}

type followUpCase struct {
	explainCase
	Explanation string             `json:"explanation"`
	History     []app.FollowUpTurn `json:"history"`
	Question    string             `json:"question"`
}

type weaknessCase struct {
	ID       string                `json:"id"`
	Language string                `json:"language"`
	Mistakes []app.MistakeSentence `json:"mistakes"`
}

type coachReplyCase struct {
	ID         string                  `json:"id"`
	Question   app.DiscussionQuestion  `json:"question"`
	Transcript []app.DiscussionMessage `json:"transcript"`
}

type summaryCase struct {
	coachReplyCase
	ReflectionJA string `json:"reflection_ja"`
}

type phraseCase struct {
	ID       string `json:"id"`
	Phrase   string `json:"phrase"`
	Japanese string `json:"japanese"`
	English  string `json:"english"`
}

type fixtures struct {
	Explain    []explainCase    `json:"explain"`
	FollowUp   []followUpCase   `json:"follow_up"`
	Weakness   []weaknessCase   `json:"weakness"`
	CoachReply []coachReplyCase `json:"coach_reply"`
	Summary    []summaryCase    `json:"summary"`
	Phrase     []phraseCase     `json:"phrase"`
}

func loadFixtures() (fixtures, error) {
	dec := json.NewDecoder(bytes.NewReader(fixturesJSON))
	dec.DisallowUnknownFields()
	var fx fixtures
	if err := dec.Decode(&fx); err != nil {
		return fixtures{}, fmt.Errorf("decode fixtures: %w", err)
	}
	return fx, nil
}

func (fx fixtures) first(n int) fixtures {
	return fixtures{
		Explain:    firstOf(fx.Explain, n),
		FollowUp:   firstOf(fx.FollowUp, n),
		Weakness:   firstOf(fx.Weakness, n),
		CoachReply: firstOf(fx.CoachReply, n),
		Summary:    firstOf(fx.Summary, n),
		Phrase:     firstOf(fx.Phrase, n),
	}
}

func firstOf[T any](items []T, n int) []T {
	return items[:min(n, len(items))]
}
