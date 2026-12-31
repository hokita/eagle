package main

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/hokita/eagle/internal/app"
	"google.golang.org/genai"
)

type cannedGenerator struct {
	failOn string
}

func (g *cannedGenerator) GenerateContent(_ context.Context, _ string, contents []*genai.Content, config *genai.GenerateContentConfig) (*genai.GenerateContentResponse, error) {
	text := "plain answer"
	if schema := config.ResponseSchema; schema != nil {
		switch {
		case schema.Properties["message"] != nil:
			text = `{"message":"Tell me more."}`
		case schema.Properties["refined_messages"] != nil:
			text = `{"refined_messages":["One.","Two."],"naturalness_why_en":"why","naturalness_fix_en":"fix","phrases":[{"phrase":"p","meaning_en":"m","example_en":"e"}]}`
		default:
			text = `{"meaning":"a meaning","examples":["one example"]}`
		}
	}
	if g.failOn != "" && promptContains(contents, g.failOn) {
		return nil, errors.New("upstream unavailable")
	}
	return &genai.GenerateContentResponse{
		Candidates:    []*genai.Candidate{{FinishReason: genai.FinishReasonStop, Content: &genai.Content{Parts: []*genai.Part{{Text: text}}}}},
		UsageMetadata: &genai.GenerateContentResponseUsageMetadata{PromptTokenCount: 300, CandidatesTokenCount: 42, ThoughtsTokenCount: 7},
	}, nil
}

func promptContains(contents []*genai.Content, needle string) bool {
	for _, c := range contents {
		for _, p := range c.Parts {
			if strings.Contains(p.Text, needle) {
				return true
			}
		}
	}
	return false
}

func smallFixtures() fixtures {
	q := app.DiscussionQuestion{ID: 1, QuestionEN: "Is tea better than coffee?", Topic: "food", Level: 1}
	transcript := []app.DiscussionMessage{
		{Role: "user", Text: "Tea is better."},
		{Role: "ai", Text: "Why?"},
		{Role: "user", Text: "It is calm."},
	}
	ex := explainCase{ID: "e1", Japanese: "猫が好き。", CorrectAnswer: "I like cats.", UserAnswer: "I like cat.", Language: "en"}
	return fixtures{
		Explain:    []explainCase{ex, {ID: "e2", Japanese: "犬が好き。", CorrectAnswer: "I like dogs.", UserAnswer: "BROKEN", Language: "en"}},
		FollowUp:   []followUpCase{{explainCase: ex, Explanation: "Plural.", Question: "Why cats?"}},
		Weakness:   []weaknessCase{{ID: "w1", Language: "en", Mistakes: []app.MistakeSentence{{SentenceID: 1, Japanese: "猫が好き。", CorrectAnswer: "I like cats.", WrongAnswers: []app.AnswerHistory{{ID: 1, IncorrectAnswer: "I like cat."}}}}}},
		CoachReply: []coachReplyCase{{ID: "c1", Question: q, Transcript: transcript}},
		Summary:    []summaryCase{{coachReplyCase: coachReplyCase{ID: "s1", Question: q, Transcript: transcript}, ReflectionJA: "難しかった。"}},
		Phrase:     []phraseCase{{ID: "p1", Phrase: "like", Japanese: "猫が好き。", English: "I like cats."}},
	}
}

func readResults(t *testing.T, path string) []result {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read %s: %v", path, err)
	}
	var results []result
	if err := json.Unmarshal(data, &results); err != nil {
		t.Fatalf("parse %s: %v", path, err)
	}
	return results
}

func TestRunWritesOneFilePerCallUnderTheModel(t *testing.T) {
	out := t.TempDir()
	if err := run(context.Background(), &cannedGenerator{}, "model-a", smallFixtures(), out); err != nil {
		t.Fatalf("run: %v", err)
	}

	for _, call := range []string{callExplain, callFollowUp, callWeakness, callCoachReply, callSummary, callPhrase} {
		results := readResults(t, filepath.Join(out, "model-a", call+".json"))
		if len(results) == 0 {
			t.Fatalf("%s has no results", call)
		}
		got := results[0]
		if got.Call != call || got.Model != "model-a" || got.Error != "" {
			t.Errorf("%s result = %+v", call, got)
		}
		if got.FinishReason != string(genai.FinishReasonStop) || got.InputTokens != 300 || got.OutputTokens != 42 || got.ThoughtsTokens != 7 || got.RawText == "" {
			t.Errorf("%s did not record the response stats: %+v", call, got)
		}
	}

	coach := readResults(t, filepath.Join(out, "model-a", callCoachReply+".json"))[0]
	reply, ok := coach.Output.(map[string]any)
	if !ok || reply["message"] != "Tell me more." {
		t.Errorf("coach output = %#v", coach.Output)
	}
}

func TestRunRecordsAFailedCaseAndContinues(t *testing.T) {
	out := t.TempDir()
	if err := run(context.Background(), &cannedGenerator{failOn: "BROKEN"}, "model-a", smallFixtures(), out); err != nil {
		t.Fatalf("run: %v", err)
	}

	results := readResults(t, filepath.Join(out, "model-a", callExplain+".json"))
	if len(results) != 2 {
		t.Fatalf("explain results = %d, want 2", len(results))
	}
	if results[0].Error != "" || results[0].Output != "plain answer" {
		t.Errorf("first case = %+v", results[0])
	}
	if results[1].ID != "e2" || results[1].Error == "" || results[1].Output != nil {
		t.Errorf("failed case = %+v", results[1])
	}
}

func TestRunKeepsEachModelInItsOwnFolder(t *testing.T) {
	out := t.TempDir()
	for _, model := range []string{"model-a", "model-b"} {
		if err := run(context.Background(), &cannedGenerator{}, model, smallFixtures(), out); err != nil {
			t.Fatalf("run %s: %v", model, err)
		}
	}
	for _, model := range []string{"model-a", "model-b"} {
		if got := readResults(t, filepath.Join(out, model, callPhrase+".json"))[0].Model; got != model {
			t.Errorf("%s folder holds results for %q", model, got)
		}
	}
}

func TestParseFlagsRequiresModel(t *testing.T) {
	if _, err := parseFlags([]string{"-out", "somewhere"}); err == nil {
		t.Fatal("expected an error without -model")
	}
	opts, err := parseFlags([]string{"-model", "gemini-helium"})
	if err != nil {
		t.Fatalf("parseFlags: %v", err)
	}
	if opts.model != "gemini-helium" || opts.outDir != defaultOutDir {
		t.Fatalf("opts = %+v", opts)
	}
}

func TestParseFlagsTakesACaseCount(t *testing.T) {
	opts, err := parseFlags([]string{"-model", "m"})
	if err != nil || opts.cases != casesPerCall {
		t.Fatalf("default cases = %d, err %v; want %d", opts.cases, err, casesPerCall)
	}
	opts, err = parseFlags([]string{"-model", "m", "-cases", "5"})
	if err != nil || opts.cases != 5 {
		t.Fatalf("cases = %d, err %v; want 5", opts.cases, err)
	}
	if _, err := parseFlags([]string{"-model", "m", "-cases", "0"}); err == nil {
		t.Fatal("expected an error for -cases 0")
	}
}
