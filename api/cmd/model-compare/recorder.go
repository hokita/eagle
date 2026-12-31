package main

import (
	"context"

	"github.com/hokita/eagle/internal/app"
	"google.golang.org/genai"
)

type callStats struct {
	FinishReason   string
	InputTokens    int32
	OutputTokens   int32
	ThoughtsTokens int32
	RawText        string
}

type recorder struct {
	inner app.ContentGenerator
	last  callStats
}

func (r *recorder) GenerateContent(ctx context.Context, model string, contents []*genai.Content, config *genai.GenerateContentConfig) (*genai.GenerateContentResponse, error) {
	resp, err := r.inner.GenerateContent(ctx, model, contents, config)
	r.last = statsOf(resp)
	return resp, err
}

func statsOf(resp *genai.GenerateContentResponse) callStats {
	if resp == nil {
		return callStats{}
	}
	stats := callStats{RawText: resp.Text()}
	if len(resp.Candidates) > 0 && resp.Candidates[0] != nil {
		stats.FinishReason = string(resp.Candidates[0].FinishReason)
	}
	if usage := resp.UsageMetadata; usage != nil {
		stats.InputTokens = usage.PromptTokenCount
		stats.OutputTokens = usage.CandidatesTokenCount
		stats.ThoughtsTokens = usage.ThoughtsTokenCount
	}
	return stats
}
