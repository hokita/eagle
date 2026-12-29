package app

import (
	"context"
	"fmt"

	"google.golang.org/genai"
)

const maxInsightOutputTokens = 1024 + thinkingAllowanceTokens

type GeminiWeaknessAnalyzer struct {
	models ContentGenerator
	model  string
}

func NewGeminiWeaknessAnalyzer(models ContentGenerator, model string) *GeminiWeaknessAnalyzer {
	return &GeminiWeaknessAnalyzer{models: models, model: model}
}

func (g *GeminiWeaknessAnalyzer) Analyze(ctx context.Context, mistakes []MistakeSentence, language string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, explainTimeout)
	defer cancel()

	prompt := buildWeaknessPrompt(mistakes, language)
	contents := []*genai.Content{{Parts: []*genai.Part{{Text: prompt}}}}

	config := &genai.GenerateContentConfig{MaxOutputTokens: maxInsightOutputTokens, ThinkingConfig: lowThinking(), AutomaticContinuation: singleRequest()}
	resp, err := g.models.GenerateContent(ctx, g.model, contents, config)
	if err != nil {
		return "", fmt.Errorf("gemini generate content: %w", err)
	}
	return resp.Text(), nil
}
