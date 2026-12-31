package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"os"

	"github.com/hokita/eagle/internal/app"
)

const defaultOutDir = ".localcache/model-compare"

type options struct {
	model  string
	outDir string
	cases  int
}

func parseFlags(args []string) (options, error) {
	fs := flag.NewFlagSet("model-compare", flag.ContinueOnError)
	var opts options
	fs.StringVar(&opts.model, "model", "", "Gemini model ID to run every fixture against (required)")
	fs.StringVar(&opts.outDir, "out", defaultOutDir, "directory that receives <model>/<call>.json")
	fs.IntVar(&opts.cases, "cases", casesPerCall, "number of fixtures to run per call, taken from the start")
	if err := fs.Parse(args); err != nil {
		return options{}, err
	}
	if opts.model == "" {
		return options{}, errors.New("-model is required")
	}
	if opts.cases < 1 {
		return options{}, errors.New("-cases must be at least 1")
	}
	return opts, nil
}

func main() {
	opts, err := parseFlags(os.Args[1:])
	if err != nil {
		log.Fatal(err)
	}
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		log.Fatal("GEMINI_API_KEY is required")
	}
	fx, err := loadFixtures()
	if err != nil {
		log.Fatal(err)
	}
	ctx := context.Background()
	client, err := app.NewGeminiClient(ctx, apiKey)
	if err != nil {
		log.Fatal(err)
	}
	if err := run(ctx, client.Models, opts.model, fx.first(opts.cases), opts.outDir); err != nil {
		log.Fatal(err)
	}
	log.Printf("wrote results to %s/%s", opts.outDir, opts.model)
}
