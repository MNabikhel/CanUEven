# Other people's work in CanUEven

CanUEven uses data, models and program parts made by others. Each stays under its own licence.

## Part of the download

| What | Used for | From | Licence |
| --- | --- | --- | --- |
| Strokes of Chinese characters, `bridge/features/strokes/strokes.txt` | "How do you write thank you in Chinese?" | "hanzi-writer-data" 2.0.1, from "Make Me a Hanzi", made from the fonts AR PL KaitiM GB and AR PL UKai, Copyright (C) 1999 Arphic Technology Co., Ltd. Changed for CanUEven; the top of the file says how. | Arphic Public License: [the full text](../bridge/features/strokes/ARPHICPL.TXT). It allows passing the file on, changed too, as long as the licence and the notice at its top stay with it. |
| How Chinese characters are read, in the same file and in `bridge/features/pinyin-table.mjs` | Pinyin | The Unihan database of the Unicode Character Database | Unicode License v3, [below](#unicode-license-v3) |
| Stars and the lines of the constellations, in `bridge/glassapps/included/look-up/app.js` | The app Look Up | d3-celestial, Copyright (c) 2015, Olaf Frohn | BSD 3-Clause: [the full text](../bridge/glassapps/included/look-up/LICENSE-d3-celestial.txt) |

**No font is part of CanUEven.** The screens use the fonts that are on your computer and phone.

## Downloaded at the first start

The start file fetches these from the npm registry into `bridge/node_modules`. Each part brings its
own licence there. `bridge/package-lock.json` names every one of them with its exact version.

| Part | Used for | Licence |
| --- | --- | --- |
| `@evenrealities/even_hub_sdk`, `@evenrealities/evenhub-simulator` | Talking to the Even app; the virtual glasses | MIT |
| `quickjs-emscripten-core`, `@jitl/quickjs-wasmfile-release-sync` | The locked box for apps | MIT |
| `@huggingface/transformers`, with `onnxruntime-node` and `sharp` | Turning speech into text | Apache-2.0; `onnxruntime-node` MIT; `sharp` Apache-2.0, with a library (libvips) under LGPL-3.0-or-later |
| `@anthropic-ai/sdk` | Claude, if you choose it | Apache-2.0 |
| `libsodium-wrappers`, with `libsodium` (Copyright (c) 2015-2026 Ahmad Ben Mrad, Frank Denis, Ryan Lester) | Hiding what phone and computer say on the same Wi-Fi. Also sent to the phone's page | ISC |
| `opencc-js` | Simplified and Traditional characters | MIT and Apache-2.0 |
| `qrcode-generator` | The code the phone scans | MIT |
| Smaller parts that these need | | MIT, Apache-2.0, BSD-3-Clause, ISC, 0BSD, Unlicense, CC0-1.0 |

**Node.js** is fetched from nodejs.org if the computer has none. Its licence (MIT, with those of the
parts it holds) is in `bridge/.local/node/LICENSE` on a Mac, and beside `node.exe` on Windows.

## Downloaded only if you ask for it

| What | When | Licence |
| --- | --- | --- |
| Electron | The window of its own, in Settings | MIT, with those of the parts it holds |
| SenseVoice Small, a speech model by FunAudioLLM (Alibaba Group), <https://huggingface.co/FunAudioLLM/SenseVoiceSmall>, in the form prepared by istupakov, <https://huggingface.co/istupakov/sensevoice-small-onnx> | **Hears better**, in Settings | [FunASR Model Open Source License Agreement, with the maker's note on SenseVoiceSmall](https://huggingface.co/FunAudioLLM/SenseVoiceSmall/blob/main/MODEL_LICENSE.md). The agreement says "for reference and learning purposes only". On 24 December 2026 the maker added a note: "Commercial use is permitted", and that the older sentence does not restrict it. Both stand there side by side, and the terms may be revised. Read them before you use the model for work. |
| GitHub's program for Copilot (`@microsoft/copilot-sdk` 2.0.16 and what it needs, named in `bridge/app/copilot/package-lock.json`) | GitHub Copilot, in Settings or under Apps | MIT for the library; the licence of each part comes with it. Using Copilot is under GitHub's terms, which only you can accept |
| Microsoft's Work IQ program | Work IQ, in Settings | Microsoft's own terms, which only you can accept |
| A model in LM Studio | The button on Home | The model's own licence, shown in LM Studio |

The standard speech model is Whisper base by OpenAI, in the form prepared by Xenova. It is downloaded
at the first start from <https://huggingface.co/Xenova/whisper-base>; its page there names its terms.

## Unicode License v3

```
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 1991-2024 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.
```
