package main

import (
	"context"

	"github.com/hokita/eagle/internal/app"
)

type identified interface {
	caseID() string
}

func (c explainCase) caseID() string    { return c.ID }
func (c weaknessCase) caseID() string   { return c.ID }
func (c coachReplyCase) caseID() string { return c.ID }
func (c phraseCase) caseID() string     { return c.ID }

func casesFor[T identified](items []T, call func(context.Context, T) (any, error)) []fixtureCase {
	cases := make([]fixtureCase, 0, len(items))
	for _, item := range items {
		cases = append(cases, fixtureCase{id: item.caseID(), call: func(ctx context.Context) (any, error) {
			return call(ctx, item)
		}})
	}
	return cases
}

func buildCalls(models app.ContentGenerator, model string, fx fixtures) []callCases {
	explainer := app.NewGeminiExplainer(models, model)
	analyzer := app.NewGeminiWeaknessAnalyzer(models, model)
	coach := app.NewGeminiCoach(models, model)
	writer := app.NewGeminiPhraseWriter(models, model)

	return []callCases{
		{callExplain, casesFor(fx.Explain, func(ctx context.Context, c explainCase) (any, error) {
			return explainer.Explain(ctx, c.Japanese, c.CorrectAnswer, c.UserAnswer, c.Language)
		})},
		{callFollowUp, casesFor(fx.FollowUp, func(ctx context.Context, c followUpCase) (any, error) {
			return explainer.AnswerFollowUp(ctx, app.FollowUpInput{
				Japanese: c.Japanese, CorrectAnswer: c.CorrectAnswer, UserAnswer: c.UserAnswer,
				Explanation: c.Explanation, History: c.History, Question: c.Question, Language: c.Language,
			})
		})},
		{callWeakness, casesFor(fx.Weakness, func(ctx context.Context, c weaknessCase) (any, error) {
			return analyzer.Analyze(ctx, c.Mistakes, c.Language)
		})},
		{callCoachReply, casesFor(fx.CoachReply, func(ctx context.Context, c coachReplyCase) (any, error) {
			return coach.Reply(ctx, &c.Question, c.Transcript)
		})},
		{callSummary, casesFor(fx.Summary, func(ctx context.Context, c summaryCase) (any, error) {
			return coach.Summarize(ctx, &c.Question, c.Transcript, c.ReflectionJA)
		})},
		{callPhrase, casesFor(fx.Phrase, func(ctx context.Context, c phraseCase) (any, error) {
			return writer.Write(ctx, app.PhraseSource{Phrase: c.Phrase, Japanese: c.Japanese, English: c.English})
		})},
	}
}
