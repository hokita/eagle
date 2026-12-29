package app

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func continuationReply(t *testing.T, text, finishReason string, token []byte) []byte {
	t.Helper()
	body, err := json.Marshal(map[string]any{
		"candidates": []map[string]any{{
			"content":           map[string]any{"role": "model", "parts": []map[string]string{{"text": text}}},
			"finishReason":      finishReason,
			"continuationToken": token,
		}},
	})
	if err != nil {
		t.Fatalf("marshal reply: %v", err)
	}
	return body
}

func newContinuingGeminiClient(t *testing.T, firstText string) (ContentGenerator, *atomic.Int32) {
	t.Helper()
	var requests atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reply := continuationReply(t, "", "STOP", nil)
		if requests.Add(1) == 1 {
			reply = continuationReply(t, firstText, "CONTINUATION", []byte("resume-here"))
		}
		w.Header().Set("Content-Type", "application/json")
		if _, err := w.Write(reply); err != nil {
			t.Errorf("write response: %v", err)
		}
	}))
	t.Cleanup(srv.Close)
	t.Setenv("GOOGLE_GEMINI_BASE_URL", srv.URL)

	client, err := NewGeminiClient(context.Background(), "test-key")
	if err != nil {
		t.Fatalf("NewGeminiClient: %v", err)
	}
	return client.Models, &requests
}

func TestGeminiCallsSendOneRequestWhenTheReplyAsksToContinue(t *testing.T) {
	ctx := context.Background()
	question := &DiscussionQuestion{ID: 1, QuestionEN: "Is remote work here to stay?", Topic: "work", Level: 2}
	transcript := []DiscussionMessage{{Role: "user", Text: "I think so."}}

	cases := []struct {
		name      string
		firstText string
		call      func(ContentGenerator) error
	}{
		{"explain", "Use the past tense.", func(m ContentGenerator) error {
			_, err := NewGeminiExplainer(m, GeminiModel).Explain(ctx, "行った", "I went", "I go", "en")
			return err
		}},
		{"follow-up", "Because it already happened.", func(m ContentGenerator) error {
			_, err := NewGeminiExplainer(m, GeminiModel).AnswerFollowUp(ctx, FollowUpInput{Japanese: "行った", CorrectAnswer: "I went", UserAnswer: "I go", Question: "Why?", Language: "en"})
			return err
		}},
		{"weakness", "You mix up tenses.", func(m ContentGenerator) error {
			_, err := NewGeminiWeaknessAnalyzer(m, GeminiModel).Analyze(ctx, []MistakeSentence{{SentenceID: 1, Japanese: "行った", CorrectAnswer: "I went"}}, "en")
			return err
		}},
		{"coach reply", `{"message":"Nice point."}`, func(m ContentGenerator) error {
			_, err := NewGeminiCoach(m, GeminiModel).Reply(ctx, question, transcript)
			return err
		}},
		{"summary", `{"refined_messages":["I think it is."],"naturalness_why_en":"Short.","naturalness_fix_en":"Add a reason.","phrases":[]}`, func(m ContentGenerator) error {
			_, err := NewGeminiCoach(m, GeminiModel).Summarize(ctx, question, transcript, "")
			return err
		}},
		{"phrase", `{"meaning":"to stay","examples":["It is here to stay."]}`, func(m ContentGenerator) error {
			_, err := NewGeminiPhraseWriter(m, GeminiModel).Write(ctx, PhraseSource{Phrase: "here to stay", Japanese: "定着する", English: "Remote work is here to stay."})
			return err
		}},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			models, requests := newContinuingGeminiClient(t, tc.firstText)

			if err := tc.call(models); err != nil {
				t.Fatalf("call: %v", err)
			}
			if got := requests.Load(); got != 1 {
				t.Fatalf("requests = %d, want 1", got)
			}
		})
	}
}
