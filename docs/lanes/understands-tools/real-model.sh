#!/bin/sh
# A real model for a cloud session, served as LM Studio serves one (llama.cpp's own server: streaming, tools,
# response_format with a JSON schema). Everything goes into the folder you give, OUTSIDE the repository.
#   sh docs/lanes/understands-tools/real-model.sh <folder> [qwen4b|qwen2b|gemma2b|gemma4b] [port]
# First time: about 12 minutes to build on 4 cores, plus the download. Then: LLM_URL=http://127.0.0.1:1234/v1
set -e
D=${1:?a folder outside the repository}; M=${2:-qwen4b}; PORT=${3:-1234}
case $M in
  qwen4b) R=Qwen/Qwen3-4B-GGUF F=Qwen3-4B-Q4_K_M.gguf ;;                       # Apache 2.0, 2.5 GB
  qwen2b) R=unsloth/Qwen3.5-2B-GGUF F=Qwen3.5-2B-Q4_K_M.gguf ;;                # Apache 2.0, 1.3 GB
  gemma2b) R=unsloth/gemma-4-E2B-it-GGUF F=gemma-4-E2B-it-Q4_K_M.gguf ;;       # Apache 2.0, 3.1 GB (the family the app offers)
  gemma4b) R=unsloth/gemma-4-E4B-it-GGUF F=gemma-4-E4B-it-Q4_K_M.gguf ;;       # Apache 2.0, 5.0 GB
  *) echo "qwen4b, qwen2b, gemma2b or gemma4b"; exit 1 ;;
esac
mkdir -p "$D/models" "$D/src"
[ -f "$D/models/$F" ] || curl -sSL --retry 5 -o "$D/models/$F" "https://huggingface.co/$R/resolve/main/$F"
if [ ! -x "$D/build/bin/llama-server" ]; then
  (cd "$D/src" && pip download --no-binary :all: --no-deps llama-cpp-python==0.3.38 && tar xzf llama_cpp_python-0.3.38.tar.gz)
  S="$D/src/llama_cpp_python-0.3.38/vendor/llama.cpp"
  cmake -S "$S" -B "$D/build" -DCMAKE_BUILD_TYPE=Release -DLLAMA_CURL=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_BUILD_WEBUI=OFF -DLLAMA_USE_PREBUILT_UI=OFF -DLLAMA_OPENSSL=OFF
  cmake --build "$D/build" -j3 --target llama-server
fi
exec "$D/build/bin/llama-server" -m "$D/models/$F" --host 127.0.0.1 --port "$PORT" --jinja -c 8192 -t 4 --parallel 1 --reasoning off --no-webui
