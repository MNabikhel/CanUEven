# Company laptop: UNFINISHED, stopped on the coordinator's word

Marks: SEEN = run here. READ = from the files. SUPPOSED = from memory or reasoning, not checked.
No CanUEven start was run. Only curl was tried, against a made-up company proxy.

## 1. Numbers
None. Neither a) nor b) was counted.

## 2. Doubts so far, worst first
1. **"Connect to Wi-Fi" while the browser works.** windows-start.bat, curl code 6: "This computer could not find the
   internet. Connect to Wi-Fi, then double-click this file again." fetch-parts.mjs OFFLINE says the same for ENOTFOUND and
   EAI_AGAIN (READ). SUPPOSED: where the proxy is set only in Windows or by a PAC file, curl.exe and npm do not use it, the
   name is not found, and the person reads this although their browser is online. Stops. Cure (words): add "If websites open
   in your browser, this network uses a proxy that CanUEven does not know. On a company computer, ask IT."
2. **nodejs.org blocked and no Node.js there: nothing starts.** The refused text only says "ask IT whether nodejs.org is
   allowed" (READ). It does not say that nothing works yet, nor that Node.js 20.17 or newer installed by IT would do
   instead (the start file does look for one first, READ). Stops.
3. **No one text to send to IT.** The facts are spread over README "On a company computer" (sites), Home's firewall note
   (port) and each error, which names one site at a time (READ). So up to three rounds with IT. Slows, may stop.
   Cure: one ready, company-neutral text with all sites, the port and Node.js.
4. **A proxy name that cannot be found gives curl code 5** (SEEN). The start file has no words for 5, so the general
   "Could not fetch Node.js. Check the internet connection..." with "(code 5)" appears (READ). Slows.
5. **A blocked speech model starts with the wrong advice.** lib.mjs speechModelProblem: "Connect to the internet, and
   CanUEven tries again in a few minutes..." comes before "On a company computer, ask IT whether huggingface.co is
   allowed", also when the reason is "the download was refused" (READ). It does say typed questions still work. Small.

## curl against the made-up proxy (SEEN, Linux curl; Windows' own curl was not tried)
| nodejs.org | curl code | What windows-start.bat would then say (READ) |
| --- | --- | --- |
| proxy answers 403 or 407 to CONNECT | 22 | "The download was refused. ... ask IT whether nodejs.org is allowed." |
| connection reset | 56 | "could not be reached, or the download was cut off. Try again. ..." |
| block page, status 403 | 22 | refused, as above |
| block page, status 200 | 0 | goes on to the checksum: "does not match Node.js's official checksum ..." |
| proxy certificate not known | 60 | "A security check on this network stands in between ..." |
| proxy name not found | 5 | the general text, with (code 5) |
407 means the proxy wants a sign-in, not that the site is refused, but gets the same words.

## Proxy and certificates in Node.js: open
- READ: nothing in the start files or bridge code sets a proxy or a certificate store for Node.js.
- SEEN in Node.js 22's docs: --use-system-ca, NODE_USE_SYSTEM_CA, --use-env-proxy and NODE_USE_ENV_PROXY are listed, and
  `proxyEnv` came with 22.21.0. The sections themselves were cut off, so their text was not read.
- SUPPOSED, check before use: --use-system-ca from 22.15 and 23.8, NODE_USE_SYSTEM_CA from 22.19 and 24.6,
  NODE_USE_ENV_PROXY from 22.21 and 24.0. The private copy is 22.24.0; a computer's own may be as old as 20.17.
- SUPPOSED risks: with the proxy setting on, requests to LM Studio at 127.0.0.1 could go to the company proxy unless
  NO_PROXY names this computer: test that first, as it touches the privacy promise. With the system store, whoever runs
  the company's inspection can read that traffic, cloud questions included.

## 3. Faults
None confirmed.

## 4. Not done
Starts from nothing with nodejs.org, registry.npmjs.org or huggingface.co blocked; npm's codes behind the proxy; what still
works after each; screens; phone page; glasses; OneDrive or network drive; AppLocker, Smart App Control, no admin rights;
firewall prompt refused; guest Wi-Fi; managed Mac. Windows and Mac: start files read, not run.

## Left behind
p/company/tools (proxy.mjs, its rules file, made-up certificates) and p/company/fresh (the project without Node.js, parts
and speech model). My finished copy is deleted and my proxy (port 8854) is stopped.
