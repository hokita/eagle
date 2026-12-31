package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/hokita/eagle/internal/app"
)

type result struct {
	ID             string `json:"id"`
	Call           string `json:"call"`
	Model          string `json:"model"`
	Output         any    `json:"output"`
	Error          string `json:"error,omitempty"`
	FinishReason   string `json:"finish_reason"`
	InputTokens    int32  `json:"input_tokens"`
	OutputTokens   int32  `json:"output_tokens"`
	ThoughtsTokens int32  `json:"thoughts_tokens"`
	RawText        string `json:"raw_text"`
	ElapsedMS      int64  `json:"elapsed_ms"`
}

type fixtureCase struct {
	id   string
	call func(context.Context) (any, error)
}

type callCases struct {
	name  string
	cases []fixtureCase
}

func run(ctx context.Context, models app.ContentGenerator, model string, fx fixtures, outDir string) error {
	rec := &recorder{inner: models}
	dir := filepath.Join(outDir, model)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return fmt.Errorf("create %s: %w", dir, err)
	}
	for _, c := range buildCalls(rec, model, fx) {
		results := make([]result, 0, len(c.cases))
		for _, fc := range c.cases {
			results = append(results, runCase(ctx, rec, model, c.name, fc))
		}
		if err := writeResults(filepath.Join(dir, c.name+".json"), results); err != nil {
			return err
		}
	}
	return nil
}

func runCase(ctx context.Context, rec *recorder, model, call string, fc fixtureCase) result {
	rec.last = callStats{}
	start := time.Now()
	out, err := fc.call(ctx)
	r := result{
		ID:             fc.id,
		Call:           call,
		Model:          model,
		FinishReason:   rec.last.FinishReason,
		InputTokens:    rec.last.InputTokens,
		OutputTokens:   rec.last.OutputTokens,
		ThoughtsTokens: rec.last.ThoughtsTokens,
		RawText:        rec.last.RawText,
		ElapsedMS:      time.Since(start).Milliseconds(),
	}
	if err != nil {
		r.Error = err.Error()
		return r
	}
	r.Output = out
	return r
}

func writeResults(path string, results []result) error {
	data, err := json.MarshalIndent(results, "", "  ")
	if err != nil {
		return fmt.Errorf("encode %s: %w", path, err)
	}
	if err := os.WriteFile(path, append(data, '\n'), 0o644); err != nil {
		return fmt.Errorf("write %s: %w", path, err)
	}
	return nil
}
