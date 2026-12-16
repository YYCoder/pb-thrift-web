//go:build js && wasm

package main

import (
	"fmt"
	"io"
	"log"
	"syscall/js"

	pbthrift "github.com/YYCoder/protobuf-thrift"
)

func transform(_ js.Value, args []js.Value) (ret any) {
	defer func() {
		if r := recover(); r != nil {
			ret = map[string]any{
				"msg": fmt.Sprintf("transform failed: %v", r),
				"res": "",
			}
		}
	}()

	if len(args) < 1 || args[0].Type() != js.TypeObject {
		return map[string]any{
			"msg": "invalid arguments: expected options object",
			"res": "",
		}
	}

	opts := args[0]
	rawContent := opts.Get("rawContent").String()
	useSpaceIndent := opts.Get("useSpaceIndent").Bool()
	indentSpace := opts.Get("indentSpace").String()
	fieldCase := opts.Get("fieldCase").String()
	nameCase := opts.Get("nameCase").String()
	task := opts.Get("task").Int()
	syntax := opts.Get("syntax").Int()

	if indentSpace == "" || indentSpace == "<undefined>" || indentSpace == "NaN" {
		indentSpace = "4"
	}
	if fieldCase == "" || fieldCase == "<undefined>" {
		fieldCase = "camelCase"
	}
	if nameCase == "" || nameCase == "<undefined>" {
		nameCase = "camelCase"
	}
	if syntax != 2 && syntax != 3 {
		syntax = 3
	}

	runner := &pbthrift.Runner{
		Config: &pbthrift.RunnerConfig{
			Pipe:           true,
			RawContent:     rawContent,
			UseSpaceIndent: useSpaceIndent,
			IndentSpace:    indentSpace,
			FieldCase:      fieldCase,
			NameCase:       nameCase,
			Task:           task,
			Syntax:         syntax,
		},
	}

	res, err := runner.Pipe()
	if err != nil {
		return map[string]any{
			"msg": err.Error(),
			"res": "",
		}
	}

	return map[string]any{
		"msg": "",
		"res": string(res),
	}
}

func main() {
	log.SetOutput(io.Discard)
	js.Global().Set("transform", js.FuncOf(transform))
	select {}
}
