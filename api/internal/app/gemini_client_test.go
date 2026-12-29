package app

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type recordedRequest struct {
	path string
	body string
}

func newGeminiStub(t *testing.T, responseText string) (*httptest.Server, *recordedRequest) {
	t.Helper()
	got := &recordedRequest{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, err := io.ReadAll(r.Body)
		if err != nil {
			t.Errorf("read request body: %v", err)
		}
		got.path = r.URL.Path
		got.body = string(body)
		w.Header().Set("Content-Type", "application/json")
		if _, err := io.WriteString(w, `{"candidates":[{"content":{"role":"model","parts":[{"text":`+responseText+`}]}}]}`); err != nil {
			t.Errorf("write response: %v", err)
		}
	}))
	t.Cleanup(srv.Close)
	return srv, got
}

func TestNewGeminiClientSendsJSONSchemaRequestsToV1Beta(t *testing.T) {
	srv, got := newGeminiStub(t, `"{\"message\":\"Nice point.\"}"`)
	t.Setenv("GOOGLE_GEMINI_BASE_URL", srv.URL)
	t.Setenv("GOOGLE_GENAI_API_VERSION", "v1")

	client, err := NewGeminiClient(context.Background(), "test-key")
	if err != nil {
		t.Fatalf("NewGeminiClient: %v", err)
	}
	coach := NewGeminiCoach(client.Models, GeminiModel)
	q := &DiscussionQuestion{ID: 1, QuestionEN: "Is remote work here to stay?", Topic: "work", Level: 2}
	reply, err := coach.Reply(context.Background(), q, []DiscussionMessage{{Role: "user", Text: "I think so."}})
	if err != nil {
		t.Fatalf("Reply: %v", err)
	}

	if reply.Message != "Nice point." {
		t.Fatalf("reply message = %q", reply.Message)
	}
	if want := "/v1beta/models/" + GeminiModel + ":generateContent"; got.path != want {
		t.Fatalf("request path = %q, want %q", got.path, want)
	}
	if !strings.Contains(got.body, `"responseSchema"`) {
		t.Fatalf("request body has no responseSchema: %s", got.body)
	}
}
