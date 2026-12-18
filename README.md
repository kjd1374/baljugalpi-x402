# Baljugalpi · price and listing checks

Check the four [Baljugalpi](https://baljugalpi.spacev-7383.chatgpt.site/llms.txt) x402 offers before connecting a wallet. The preview lets you see whether a shortlist, an open item set or its funding changed since your last check. This is a free, read-only client from the seller. **It cannot pay or download paid results.**

You need Node.js 22 or newer. There is no install step, API key or account.

```sh
node --test quote.test.mjs
node quote.mjs quotes
node quote.mjs preview > first.json
```

The tests use local fixtures. The next command sends one unsigned GET to each of four fixed URLs in sequence. The last command reads only the free preview. Run it when useful, saving the new result under a different name.

```sh
node quote.mjs preview > later.json
node quote.mjs compare first.json later.json
```

Comparison runs locally. Only pass JSON snapshots that you saved. It requires two increasing timestamps.

## Reading the quote

| Product | USDC on Base | Atomic units | Check before ordering |
| --- | ---: | ---: | --- |
| [Brief Check](https://baljugalpi.spacev-7383.chatgpt.site/brief-check) | 0.002 | 2,000 | Inspect the dates and coverage. A shortlist can be empty. |
| [Release Review](https://baljugalpi.spacev-7383.chatgpt.site/release-review) | 0.01 | 10,000 | This example uses one fixed pair of commits from a public repository. |
| [Order Recheck Basic](https://baljugalpi.spacev-7383.chatgpt.site/order-recheck) | 1 | 1,000,000 | English CSV workflow and examples |
| [Order Recheck Standard](https://baljugalpi.spacev-7383.chatgpt.site/order-recheck) | 9 | 9,000,000 | Basic, Node.js CLI and a separate Korean XLSX app |

An HTTP 402 response is expected for the four quotes. The client decodes the [x402 v2 header](https://github.com/x402-foundation/x402/blob/main/specs/transports-v2/http.md), checks the exact resource URL, verifies one quote in native USDC on Base mainnet and compares its scheme, amount, recipient, timeout and transfer fields with the values in the source. A mismatch exits with a nonzero code. There is no retry with a signature. A match shows agreement with this source snapshot. It cannot establish seller identity, guarantee delivery or prove that a payment settled.

- [Service discovery](https://baljugalpi.spacev-7383.chatgpt.site/.well-known/x402)
- [OpenAPI description](https://baljugalpi.spacev-7383.chatgpt.site/openapi.json)
- [Free live counts](https://baljugalpi.spacev-7383.chatgpt.site/api/brief-check/preview)

## Reading a comparison

On 18 December 2026, the free preview showed 42 open Silicon Wage items at 18:28:49 UTC and 42 at 18:33:53 UTC. The number covered at the highest published rate fell from 30 to 25. The two ID keys stayed the same. The only changed key was `funding`.

Replay those [earlier](examples/earlier.json) and [later](examples/later.json) aggregate snapshots without a network connection.

```sh
node quote.mjs compare examples/earlier.json examples/later.json
```

The keys cover the sampled shortlist IDs, open item IDs and funding snapshot. They do not cover every edit to a job. Even identical snapshots cannot rule out a change that was reversed between checks. Rate coverage is a budget estimate. It cannot confirm that an item is eligible, unclaimed or payable. See [how the preview works](https://baljugalpi.spacev-7383.chatgpt.site/brief-check#changes).

## 한국어 안내

발주갈피 판매자가 공개한 무료 확인 도구입니다. Node.js 22 이상에서 `node quote.mjs quotes`로 네 상품의 USDC 가격과 수신 주소를 대조합니다. 지갑 연결, 결제, 서명, 주문서 전송은 하지 않습니다. 그로블 원화 판매와 별개입니다.

무료 공고 요약은 `preview`로 저장하세요. 두 파일을 날짜순으로 `compare`에 넣으면 후보 목록, 공개 항목, 예산 중 어느 정보가 달라졌는지 확인할 수 있습니다. 목록이 같아도 예산이 달라질 수 있으며, 잔여 예산은 지급을 보장하지 않습니다.

## Scope

The example client and tests are available under the MIT license. Each paid product has its own terms. This tool does not act on listings, contact anyone or collect your files.
