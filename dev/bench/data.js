window.BENCHMARK_DATA = {
  "lastUpdate": 1798807110499,
  "repoUrl": "https://github.com/endavis/bastproxy-webclient",
  "entries": {
    "Benchmark": [
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d09b6fdbf3de8faf18aedd329345c2c7d9995249",
          "message": "Initial commit",
          "timestamp": "2026-11-27T19:17:40Z",
          "tree_id": "c3eb2a734144931e6a626c96f5b1dc03ddf4aa25",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d09b6fdbf3de8faf18aedd329345c2c7d9995249"
        },
        "date": 1795807100396,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8100329.876560538,
            "unit": "iter/sec",
            "range": "stddev: 1.5357125128300484e-8",
            "extra": "mean: 123.45176248854295 nsec\nrounds: 83036"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8197921.272985117,
            "unit": "iter/sec",
            "range": "stddev: 1.2454026151247692e-8",
            "extra": "mean: 121.98214238716018 nsec\nrounds: 85092"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5219778.47646747,
            "unit": "iter/sec",
            "range": "stddev: 3.5608331338227555e-8",
            "extra": "mean: 191.57901135236654 nsec\nrounds: 56552"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2102649.2569203484,
            "unit": "iter/sec",
            "range": "stddev: 7.842835556175278e-8",
            "extra": "mean: 475.59049456715053 nsec\nrounds: 199243"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 456890.52828623995,
            "unit": "iter/sec",
            "range": "stddev: 2.2956450473778452e-7",
            "extra": "mean: 2.188708099839409 usec\nrounds: 47396"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1c34e3cb20c0861440f81e238cd4360cebef314d",
          "message": "chore: configure the project from the template placeholders (merges PR #6, addresses #5)\n\nRun the template's configure step with this project's values: project\nbastproxy-webclient, package bastproxy_webclient, description \"A web\nclient for bastproxy\", author Bast, GitHub user endavis. This fills the\nplaceholders, renames src/package_name to src/bastproxy_webclient, moves\nREADME.template.md onto README.md and records the values in\n.config/pyproject_template/settings.toml. CODEOWNERS, which configure\nleaves alone, now names endavis instead of the @username placeholder.\n\nThe template management suite stays, so template sync keeps working.\n\nAddresses #5\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-27T19:30:07Z",
          "tree_id": "20ef89109878eb727ffe801842930bfdd585e38a",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/1c34e3cb20c0861440f81e238cd4360cebef314d"
        },
        "date": 1795807842586,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7976706.44592322,
            "unit": "iter/sec",
            "range": "stddev: 1.0825234487578483e-8",
            "extra": "mean: 125.36502462254776 nsec\nrounds: 83459"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8357235.175249649,
            "unit": "iter/sec",
            "range": "stddev: 1.0462384488958664e-8",
            "extra": "mean: 119.65679785601198 nsec\nrounds: 87482"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5457756.3920481745,
            "unit": "iter/sec",
            "range": "stddev: 1.357435352556596e-8",
            "extra": "mean: 183.22547365012056 nsec\nrounds: 56202"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2059408.58342418,
            "unit": "iter/sec",
            "range": "stddev: 6.448349842252064e-8",
            "extra": "mean: 485.57629993815954 nsec\nrounds: 199243"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 452273.7520295903,
            "unit": "iter/sec",
            "range": "stddev: 1.9907092665529327e-7",
            "extra": "mean: 2.211050266597329 usec\nrounds: 47825"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "2fca3f37996f5367e16d20b2fca7dbe25013ebc5",
          "message": "feat: add the Svelte web app under src/web/ with doit tasks and CI (merges PR #11, addresses #7)\n\n* feat: add the Svelte web app under src/web with doit tasks and CI\n\nAdd a Vite, Svelte 5 and TypeScript app under src/web/ with a relative\nbase so the build works at /webclient/ and fits the proxy CSP.\n\n- web checks that mirror the Python ones: ESLint, Prettier, tsc and\n  svelte-check, Vitest coverage, knip, npm audit, a lockfile license\n  allowlist script and a CycloneDX SBOM\n- doit web_* tasks in tools/doit/web.py; doit check, audit, licenses and\n  sbom cover the web app; web_build checks the built index.html for\n  inline code and absolute URLs\n- CI sets up Node from .nvmrc; CodeQL scans javascript-typescript;\n  dependabot gains an npm entry for /src/web\n- ruff, mypy, bandit, vulture, codespell, pyright and mutmut skip\n  src/web; the wheel check rejects app sources\n- ADR-0001 records the hybrid layout\n\nTest assertions changed: test_analyze_matrix_languages_exact gains\njavascript-typescript; test_task_dep_covers_full_check_set gains\nweb_install and web_build.\n\nAddresses #7\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* fix: allow only the licenses the repo admin approved\n\nThe license allowlist had Python-2.0 and Unlicense, which no package\nuses and nobody approved. Both are removed, and the tests now expect\nthe script to reject them. The doc lists the whole allowlist and says\nthat a new license is a decision for the repo admin, not an edit to\nthe list.\n\nAddresses #7\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-27T20:17:41Z",
          "tree_id": "daca470a853de0c11fc142ba79e267ba0372334c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/2fca3f37996f5367e16d20b2fca7dbe25013ebc5"
        },
        "date": 1795810695182,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7822831.834270848,
            "unit": "iter/sec",
            "range": "stddev: 1.2450357737302625e-8",
            "extra": "mean: 127.83094679590646 nsec\nrounds: 83809"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8469559.465025766,
            "unit": "iter/sec",
            "range": "stddev: 1.2606929877576013e-8",
            "extra": "mean: 118.06989538587034 nsec\nrounds: 86126"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5534551.720060632,
            "unit": "iter/sec",
            "range": "stddev: 1.4635054603077938e-8",
            "extra": "mean: 180.6831068856729 nsec\nrounds: 56584"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2091665.1277666374,
            "unit": "iter/sec",
            "range": "stddev: 8.520631740083887e-8",
            "extra": "mean: 478.08800114564417 nsec\nrounds: 196890"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 450738.91688245244,
            "unit": "iter/sec",
            "range": "stddev: 1.9804222917448186e-7",
            "extra": "mean: 2.2185792318899957 usec\nrounds: 46817"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "49699333+dependabot[bot]@users.noreply.github.com",
            "name": "dependabot[bot]",
            "username": "dependabot[bot]"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "6627df9a6c238dbfddaf4cfb9e73bd520340f2ed",
          "message": "chore(deps): Bump @types/node from 22.20.5 to 26.6.6 in /src/web (merges PR #16)\n\nBumps [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/HEAD/types/node) from 22.20.5 to 26.6.6.\n- [Release notes](https://github.com/DefinitelyTyped/DefinitelyTyped/releases)\n- [Commits](https://github.com/DefinitelyTyped/DefinitelyTyped/commits/HEAD/types/node)\n\n---\nupdated-dependencies:\n- dependency-name: \"@types/node\"\n  dependency-version: 26.6.6\n  dependency-type: direct:development\n  update-type: version-update:semver-major\n...\n\nSigned-off-by: dependabot[bot] <support@github.com>\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
          "timestamp": "2026-11-29T16:16:44Z",
          "tree_id": "15ac53a4973ce15ceca43af5a0e4bb00cb50d082",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/6627df9a6c238dbfddaf4cfb9e73bd520340f2ed"
        },
        "date": 1795969044908,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10115475.750741147,
            "unit": "iter/sec",
            "range": "stddev: 9.208512174209686e-9",
            "extra": "mean: 98.85842491656722 nsec\nrounds: 102839"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10390223.355854673,
            "unit": "iter/sec",
            "range": "stddev: 1.0563723540393136e-8",
            "extra": "mean: 96.24432177740636 nsec\nrounds: 105054"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8098143.102277572,
            "unit": "iter/sec",
            "range": "stddev: 1.2363843225941238e-8",
            "extra": "mean: 123.48509866647746 nsec\nrounds: 83767"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2901552.958257603,
            "unit": "iter/sec",
            "range": "stddev: 5.812995744740944e-8",
            "extra": "mean: 344.6430288835759 nsec\nrounds: 191682"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 600553.9662908801,
            "unit": "iter/sec",
            "range": "stddev: 2.404376825794057e-7",
            "extra": "mean: 1.6651292908381974 usec\nrounds: 63723"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "49699333+dependabot[bot]@users.noreply.github.com",
            "name": "dependabot[bot]",
            "username": "dependabot[bot]"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f8845acd9b35e753c0455a4ea5dc59855c0334e3",
          "message": "chore(deps): Bump actions/setup-node from 6.5.0 to 7.1.0 (merges PR #14)\n\nBumps [actions/setup-node](https://github.com/actions/setup-node) from 6.5.0 to 7.1.0.\n- [Release notes](https://github.com/actions/setup-node/releases)\n- [Commits](https://github.com/actions/setup-node/compare/249970729cb0ef3589644e2896645e5dc5ba9c38...949feb2413d6458794dcd2491c4babbbce0c15c1)\n\n---\nupdated-dependencies:\n- dependency-name: actions/setup-node\n  dependency-version: 7.1.0\n  dependency-type: direct:production\n  update-type: version-update:semver-major\n...\n\nSigned-off-by: dependabot[bot] <support@github.com>\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
          "timestamp": "2026-11-29T17:27:29Z",
          "tree_id": "b9833f734f3ad9864e560d26f01f86c84161fe6c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/f8845acd9b35e753c0455a4ea5dc59855c0334e3"
        },
        "date": 1795973285039,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16888440.839655325,
            "unit": "iter/sec",
            "range": "stddev: 6.2066800404712e-9",
            "extra": "mean: 59.21209716718935 nsec\nrounds: 164231"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 17150552.525197778,
            "unit": "iter/sec",
            "range": "stddev: 5.283733307198552e-9",
            "extra": "mean: 58.307159406718185 nsec\nrounds: 174277"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12688043.940733504,
            "unit": "iter/sec",
            "range": "stddev: 6.754847838577887e-9",
            "extra": "mean: 78.81435504724374 nsec\nrounds: 131909"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4804599.552713717,
            "unit": "iter/sec",
            "range": "stddev: 1.4051130440570234e-8",
            "extra": "mean: 208.13389108259472 nsec\nrounds: 49138"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 903752.5109961939,
            "unit": "iter/sec",
            "range": "stddev: 8.803835501752225e-8",
            "extra": "mean: 1.1064976172489014 usec\nrounds: 92456"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "49699333+dependabot[bot]@users.noreply.github.com",
            "name": "dependabot[bot]",
            "username": "dependabot[bot]"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "38e40cbec33eef9fe57809c41944abd6c74d1b03",
          "message": "chore(deps): Bump cyclonedx-bom from 8.0.1 to 9.0.0 (merges PR #4)\n\nBumps [cyclonedx-bom](https://github.com/CycloneDX/cyclonedx-python) from 8.0.1 to 9.0.0.\n- [Release notes](https://github.com/CycloneDX/cyclonedx-python/releases)\n- [Changelog](https://github.com/CycloneDX/cyclonedx-python/blob/main/CHANGELOG.md)\n- [Commits](https://github.com/CycloneDX/cyclonedx-python/compare/v8.0.1...v9.0.0)\n\n---\nupdated-dependencies:\n- dependency-name: cyclonedx-bom\n  dependency-version: 9.0.0\n  dependency-type: direct:production\n  update-type: version-update:semver-major\n...\n\nSigned-off-by: dependabot[bot] <support@github.com>\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
          "timestamp": "2026-11-29T18:34:37Z",
          "tree_id": "f245274d9c82289b4504cff281f75ae867c82d4f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/38e40cbec33eef9fe57809c41944abd6c74d1b03"
        },
        "date": 1795977315466,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10124727.143680412,
            "unit": "iter/sec",
            "range": "stddev: 8.563606630647882e-9",
            "extra": "mean: 98.76809377763564 nsec\nrounds: 103692"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10514559.20582335,
            "unit": "iter/sec",
            "range": "stddev: 1.6267907964308484e-8",
            "extra": "mean: 95.10622180396902 nsec\nrounds: 104669"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8204367.056423889,
            "unit": "iter/sec",
            "range": "stddev: 1.1179382087684925e-8",
            "extra": "mean: 121.88630678304621 nsec\nrounds: 84268"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2972276.2910843715,
            "unit": "iter/sec",
            "range": "stddev: 4.022323065128113e-8",
            "extra": "mean: 336.4424777735489 nsec\nrounds: 193912"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 624002.482732286,
            "unit": "iter/sec",
            "range": "stddev: 1.3064874086812812e-7",
            "extra": "mean: 1.60255772640736 usec\nrounds: 64629"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "370176356131ba5a8b3232d150ea120e30777346",
          "message": "chore: move the Node pin to 22.23.5 so jsdom 31 installs (merges PR #18, addresses #17)\n\njsdom 31.0.1 requires Node ^22.22.2, and engine-strict made npm ci refuse\nit on the pinned 22.22.1. Pin 22.23.5, the newest Node 22 release, in\n.nvmrc and in the engines entry of package.json and package-lock.json.\n\nAddresses #17\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T18:56:35Z",
          "tree_id": "5db24b3ea5936bcd999acc9286f7c01a3a810eff",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/370176356131ba5a8b3232d150ea120e30777346"
        },
        "date": 1795978630559,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8070792.298588237,
            "unit": "iter/sec",
            "range": "stddev: 1.3366384577630755e-8",
            "extra": "mean: 123.9035726610041 nsec\nrounds: 79403"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8357347.598282568,
            "unit": "iter/sec",
            "range": "stddev: 1.3170001734025453e-8",
            "extra": "mean: 119.65518823286705 nsec\nrounds: 84948"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5043879.931346505,
            "unit": "iter/sec",
            "range": "stddev: 5.2778255452335714e-8",
            "extra": "mean: 198.2600723275032 nsec\nrounds: 55857"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2098996.6706763585,
            "unit": "iter/sec",
            "range": "stddev: 7.55242296553069e-8",
            "extra": "mean: 476.4180972606167 nsec\nrounds: 185529"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 445385.74115261936,
            "unit": "iter/sec",
            "range": "stddev: 1.973036646921149e-7",
            "extra": "mean: 2.2452447566284617 usec\nrounds: 46020"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "49699333+dependabot[bot]@users.noreply.github.com",
            "name": "dependabot[bot]",
            "username": "dependabot[bot]"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "bee56ef2b50f17451bfe501bc7ffcc49ccbbfb06",
          "message": "chore(deps): Bump jsdom from 29.1.1 to 31.0.1 in /src/web (merges PR #15)\n\nBumps [jsdom](https://github.com/jsdom/jsdom) from 29.1.1 to 31.0.1.\n- [Release notes](https://github.com/jsdom/jsdom/releases)\n- [Commits](https://github.com/jsdom/jsdom/compare/v29.1.1...v31.0.1)\n\n---\nupdated-dependencies:\n- dependency-name: jsdom\n  dependency-version: 31.0.1\n  dependency-type: direct:development\n  update-type: version-update:semver-major\n...\n\nSigned-off-by: dependabot[bot] <support@github.com>\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
          "timestamp": "2026-11-29T19:03:03Z",
          "tree_id": "653be026a6c437b807339d67c131b9d3ed86a26a",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/bee56ef2b50f17451bfe501bc7ffcc49ccbbfb06"
        },
        "date": 1795979025318,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8156114.831678584,
            "unit": "iter/sec",
            "range": "stddev: 1.1883533225793248e-8",
            "extra": "mean: 122.6073958787303 nsec\nrounds: 84589"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8429245.009471837,
            "unit": "iter/sec",
            "range": "stddev: 1.5038698011088147e-8",
            "extra": "mean: 118.63458695011386 nsec\nrounds: 88246"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5489848.505180259,
            "unit": "iter/sec",
            "range": "stddev: 1.7208109605587876e-8",
            "extra": "mean: 182.15438897018615 nsec\nrounds: 57264"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2095304.2410717774,
            "unit": "iter/sec",
            "range": "stddev: 8.034850023473193e-8",
            "extra": "mean: 477.2576604381262 nsec\nrounds: 196464"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 452388.79021335073,
            "unit": "iter/sec",
            "range": "stddev: 7.245706890904159e-7",
            "extra": "mean: 2.210488017460359 usec\nrounds: 47419"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "080c6af7e113c02c94c1a9f00a3ff3681bbf571d",
          "message": "feat: doit provides the pinned Node for the web tasks (merges PR #20, addresses #19)\n\nfeat: doit provides the pinned Node for the web tasks (addresses #19)\n\nA new web_node task downloads the official Node build for the version in\n.nvmrc, checks it against the release's SHASUMS256.txt, and unpacks it\nunder the gitignored .cache/node/<version>/. It is cached by version, so\na second run downloads nothing and a changed .nvmrc fetches the new one.\nEvery web_* npm command runs with that Node's bin directory first on PATH\nfor the task only; nothing system-wide changes. A failed download or a\nchecksum mismatch fails the task and never falls back to a system Node.\n\nArchives are chosen for linux and darwin (x64, arm64) and windows; unpacking\nrefuses members outside the target. Standard library only.\n\nThe worktree rebuildable list gains .cache and node_modules so doit\npr_merge can remove a worktree that has run a web task.\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T19:31:31Z",
          "tree_id": "51fe33b6063d58aec9b43e268ed487ae98b66286",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/080c6af7e113c02c94c1a9f00a3ff3681bbf571d"
        },
        "date": 1795980723102,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8205217.148441199,
            "unit": "iter/sec",
            "range": "stddev: 1.198556042437541e-8",
            "extra": "mean: 121.87367889343145 nsec\nrounds: 84732"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8360715.3757268125,
            "unit": "iter/sec",
            "range": "stddev: 1.2453088013514231e-8",
            "extra": "mean: 119.60698995964421 nsec\nrounds: 86949"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5419964.962392235,
            "unit": "iter/sec",
            "range": "stddev: 1.833358629918824e-8",
            "extra": "mean: 184.50303773894237 nsec\nrounds: 55301"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2020221.01510094,
            "unit": "iter/sec",
            "range": "stddev: 3.974509844465656e-7",
            "extra": "mean: 494.995345818653 nsec\nrounds: 198453"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 452108.0217982526,
            "unit": "iter/sec",
            "range": "stddev: 2.636638904591093e-7",
            "extra": "mean: 2.211860776153707 usec\nrounds: 47104"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f16791a74384d08a67ec3ec4923e8394d8211239",
          "message": "feat: add a typed client for the proxy socket protocol (merges PR #21, addresses #9)\n\nAdd src/web/src/lib/protocol/: hand-written types for every protocol v1\nmessage, a Connection class (hello check, typed sends, calls with timeout,\nper-topic subscription stores, reconnect with backoff that stops on close\n4001, user-visible 1008 and 1009), and Svelte stores for state, output lines\nand topics.\n\nThe core JSON Schema is vendored with a provenance file; tests check its\nsha256 (and byte-equality with core when BASTPROXY_CORE_DIR is set) and check\nthe types, enums, close codes and field tables against it. No new dependency.\n\nThe unanchored lib/ ignore rule hid src/web/src/lib/ from git and knip; anchor\nit to the repository root.\n\nAddresses #9\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T19:50:09Z",
          "tree_id": "d0091c7818128dcb802dd5f7e028bd6fae789b7c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/f16791a74384d08a67ec3ec4923e8394d8211239"
        },
        "date": 1795981847402,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9478940.807919515,
            "unit": "iter/sec",
            "range": "stddev: 1.0514348251283439e-8",
            "extra": "mean: 105.49701915687825 nsec\nrounds: 97771"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9569280.764111558,
            "unit": "iter/sec",
            "range": "stddev: 1.6764291674759188e-8",
            "extra": "mean: 104.50106174649825 nsec\nrounds: 101917"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7055088.550832169,
            "unit": "iter/sec",
            "range": "stddev: 1.3905290301846311e-8",
            "extra": "mean: 141.74166529519277 nsec\nrounds: 72972"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2597144.889681164,
            "unit": "iter/sec",
            "range": "stddev: 5.384550533727534e-8",
            "extra": "mean: 385.03820251736664 nsec\nrounds: 193611"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 580187.524298556,
            "unit": "iter/sec",
            "range": "stddev: 1.7232972965517816e-7",
            "extra": "mean: 1.723580666800782 usec\nrounds: 61516"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "6f9c5234b580d8e26bfe62bb7c47f764433477a6",
          "message": "feat: add the output panel and input line to the web client (merges PR #22, addresses #10)\n\nReplace the placeholder app with a terminal view on the protocol client:\na status bar, an output panel and an input line.\n\n- Output: spans render as text only, coloured through generated CSS classes\n  (xterm 256 palette, no inline styles); prompt lines are distinct; the\n  panel caps its lines, auto-scrolls while pinned and offers a jump button.\n- Input: Enter sends, Up/Down walk a history, view-only sessions disable\n  input and say how to get a full session.\n- Status: connection state, reconnect countdown and a login notice.\n- The window size is sent as cols/rows on open, on resize and after a\n  reconnect. The connection state gains viewOnly.\n- Add a Playwright smoke test against the built app with a mocked /ws and\n  the proxy's client CSP (style-src 'self'). New doit tasks web_e2e (in\n  doit check and CI) and web_browsers (manual Chromium download); the test\n  fails naming web_browsers when Chromium is missing.\n- Add @playwright/test 1.65.1 as a dev dependency, approved on the issue.\n\nAddresses #10\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T20:21:47Z",
          "tree_id": "8879e54422b075535f08f8d64a1245061687b2a1",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/6f9c5234b580d8e26bfe62bb7c47f764433477a6"
        },
        "date": 1795983754196,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12480829.260528162,
            "unit": "iter/sec",
            "range": "stddev: 1.0077705131217253e-8",
            "extra": "mean: 80.12288119048286 nsec\nrounds: 130040"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13148783.90491782,
            "unit": "iter/sec",
            "range": "stddev: 9.926855507188817e-9",
            "extra": "mean: 76.05266062863706 nsec\nrounds: 137024"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9634323.41428495,
            "unit": "iter/sec",
            "range": "stddev: 1.1569329282626504e-8",
            "extra": "mean: 103.79556062206566 nsec\nrounds: 99345"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3366265.1139764744,
            "unit": "iter/sec",
            "range": "stddev: 4.579329077285544e-8",
            "extra": "mean: 297.06513484278963 nsec\nrounds: 189862"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 772335.6797920206,
            "unit": "iter/sec",
            "range": "stddev: 1.391835729383656e-7",
            "extra": "mean: 1.294773796115811 usec\nrounds: 83999"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "35778de63c923c81a0f835072002bd5427e0aa09",
          "message": "feat: ship the built client as a release zip and in the wheel (merges PR #24, addresses #8)\n\nThe wheel now carries the built web bundle under bastproxy_webclient/web\nthrough a hatchling build hook (hatch_build.py), and the sdist carries\nsrc/web/dist so a wheel built from it still has the bundle. A wheel\nbuild without a bundle fails. assets_dir() returns the installed bundle\ndirectory. doit web_zip writes bastproxy-webclient-<version>.zip, and\nthe release workflow builds the web app first and attaches the zip, the\nwheel and the sdist to the GitHub release. The docs describe both\ninstalls and ADR-0001 records the decision.\n\nAddresses #8\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T20:54:42Z",
          "tree_id": "7fa5ff13d7637d1bf2a2f316a6ebbd2bee6d89c6",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/35778de63c923c81a0f835072002bd5427e0aa09"
        },
        "date": 1795985720404,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8139792.1766302725,
            "unit": "iter/sec",
            "range": "stddev: 1.1532882342020296e-8",
            "extra": "mean: 122.85325943223063 nsec\nrounds: 83036"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8436299.351232018,
            "unit": "iter/sec",
            "range": "stddev: 1.0559960411074053e-8",
            "extra": "mean: 118.53538599883397 nsec\nrounds: 86491"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5417782.332273671,
            "unit": "iter/sec",
            "range": "stddev: 2.1537909998582866e-8",
            "extra": "mean: 184.57736739311412 nsec\nrounds: 55424"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2127639.6314978492,
            "unit": "iter/sec",
            "range": "stddev: 6.746165730764814e-8",
            "extra": "mean: 470.0044054434182 nsec\nrounds: 198847"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 448745.8893223428,
            "unit": "iter/sec",
            "range": "stddev: 1.7879028520786758e-7",
            "extra": "mean: 2.228432669344589 usec\nrounds: 46233"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "81774186a06ae7832b0ba256f7d09c232c48beaa",
          "message": "fix: the web client page scrolls past the input line into white space (merges PR #25, addresses #23)\n\nfix: the web client page no longer scrolls past the input line\n\nThe width probe in OutputPanel was position: absolute with no top or\nleft, so it sat at its static position below the last output line,\noutside the scroller's clip, and grew the document to the height of the\nscrollback. Pin it to the top-left corner so it adds no height, and give\nhtml and body the terminal's black background.\n\nAdd a Playwright test that the document does not grow taller than the\nwindow once output overflows.\n\nAddresses #23\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T21:04:07Z",
          "tree_id": "5c2f16541b24a59e97f4555feb572b59a5b51eef",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/81774186a06ae7832b0ba256f7d09c232c48beaa"
        },
        "date": 1795986286525,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15594200.835163241,
            "unit": "iter/sec",
            "range": "stddev: 6.9933096001326926e-9",
            "extra": "mean: 64.12640253709621 nsec\nrounds: 152463"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15684878.62566648,
            "unit": "iter/sec",
            "range": "stddev: 6.830573315676163e-9",
            "extra": "mean: 63.755673465245444 nsec\nrounds: 162629"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11744620.72126184,
            "unit": "iter/sec",
            "range": "stddev: 7.346269836019052e-9",
            "extra": "mean: 85.14536345900494 nsec\nrounds: 121183"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4449809.118039434,
            "unit": "iter/sec",
            "range": "stddev: 1.2933605784218886e-8",
            "extra": "mean: 224.72874082306603 nsec\nrounds: 45490"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 842521.431063889,
            "unit": "iter/sec",
            "range": "stddev: 1.003984803916677e-7",
            "extra": "mean: 1.1869134281097822 usec\nrounds: 88285"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "13984d1c54cd3877435ae80e9450a088acdc5c8e",
          "message": "fix: the web client's text is readable on black, with axe and layout checks (merges PR #27, addresses #26)\n\nThe page text outside the output panel inherited the browser's black\nagainst the black background from #23. html and body now set the output\npanel's text colour.\n\nAdd browser regression checks to web_e2e (and so doit check): axe-core\non connected, not logged in, view-only and scrolled-up states, with no\nrule disabled and an inconclusive color-contrast result failing too, and\nlayout invariants at desktop and phone widths. The scrolled output log\nbecomes keyboard focusable, which axe requires of a scrollable region.\nAdd @axe-core/playwright 4.14.1 (MPL-2.0) as a dev dependency.\n\nAddresses #26\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T21:28:22Z",
          "tree_id": "8d22e9fc6703a6531db400c447ac7c6d4a6baa44",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/13984d1c54cd3877435ae80e9450a088acdc5c8e"
        },
        "date": 1795987740833,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10161175.068905354,
            "unit": "iter/sec",
            "range": "stddev: 1.108042892085247e-8",
            "extra": "mean: 98.41381466402865 nsec\nrounds: 103477"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10250821.740216345,
            "unit": "iter/sec",
            "range": "stddev: 9.23930929456159e-9",
            "extra": "mean: 97.5531547950706 nsec\nrounds: 104254"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7987930.7808644185,
            "unit": "iter/sec",
            "range": "stddev: 1.2354527020196573e-8",
            "extra": "mean: 125.1888664828646 nsec\nrounds: 82319"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2935856.7219346436,
            "unit": "iter/sec",
            "range": "stddev: 4.6389056199246836e-8",
            "extra": "mean: 340.6160772522404 nsec\nrounds: 191645"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 566201.9899760563,
            "unit": "iter/sec",
            "range": "stddev: 3.2020700179456445e-7",
            "extra": "mean: 1.7661541600061992 usec\nrounds: 61298"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8732c5e6d0f265f0f01fad2d966f6d7d1086dd9d",
          "message": "feat: the input line keeps the focus unless text is being selected (merges PR #30, addresses #28)\n\nAdd focus.ts with focusInput() and a keepFocus attachment on the input.\nThe input is focused on load and on each reconnect. A click that ends\nwith no selection returns the focus; a selection is left alone so it can\nbe copied. A printable key without Ctrl/Cmd/Alt moves the focus to the\ninput. Nothing is forced while the input is disabled (view only).\nPlaywright tests cover focus, selection, typing and Jump to newest.\n\nAddresses #28\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T21:48:30Z",
          "tree_id": "4bc8981a99f65b36027ce09eecd7883bbdaf6e87",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/8732c5e6d0f265f0f01fad2d966f6d7d1086dd9d"
        },
        "date": 1795988943346,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10823957.876220666,
            "unit": "iter/sec",
            "range": "stddev: 9.355052210249663e-9",
            "extra": "mean: 92.38764705440296 nsec\nrounds: 111745"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 11169748.794714963,
            "unit": "iter/sec",
            "range": "stddev: 1.1765298098274581e-8",
            "extra": "mean: 89.52752818157882 nsec\nrounds: 116388"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8252004.902267458,
            "unit": "iter/sec",
            "range": "stddev: 9.82115616760076e-9",
            "extra": "mean: 121.18267158629818 nsec\nrounds: 85904"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3057445.360063523,
            "unit": "iter/sec",
            "range": "stddev: 3.5165557607742526e-8",
            "extra": "mean: 327.07044026429423 nsec\nrounds: 189934"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 668193.6904470475,
            "unit": "iter/sec",
            "range": "stddev: 1.3440119676237826e-7",
            "extra": "mean: 1.4965720483396983 usec\nrounds: 71155"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "378f4f152158f5b92b1983e5ceb0a90b131e334a",
          "message": "feat: a menu bar with Help -> About, and the status line at the bottom (merges PR #31, addresses #29)\n\nReplace the title line with a menu bar holding Help -> About. About is a\nmodal dialog showing the client version, the proxy version from hello and\nlinks to both repositories; x, Escape and a backdrop click close it and\nthe focus returns to the input. The status line moves below the input.\n\nThe client version is passed by doit web_build from the hatch-vcs version\ninto Vite define, and web_build checks it is in the bundle. focus.ts\nleaves keys and clicks inside the menu and dialog alone and does not\npull focus behind an open overlay.\n\nAddresses #29\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T22:05:08Z",
          "tree_id": "f872792b896e6be411cc0e246d1e769880766e7e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/378f4f152158f5b92b1983e5ceb0a90b131e334a"
        },
        "date": 1795989957419,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12593750.907322701,
            "unit": "iter/sec",
            "range": "stddev: 8.89059197157681e-9",
            "extra": "mean: 79.4044607805086 nsec\nrounds: 133174"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12817061.931036761,
            "unit": "iter/sec",
            "range": "stddev: 8.639132501103834e-9",
            "extra": "mean: 78.02100086436197 nsec\nrounds: 135373"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9788419.42685349,
            "unit": "iter/sec",
            "range": "stddev: 1.0682161989105667e-8",
            "extra": "mean: 102.16153971259202 nsec\nrounds: 100837"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3461629.507851615,
            "unit": "iter/sec",
            "range": "stddev: 4.0910187568424545e-8",
            "extra": "mean: 288.88129065569126 nsec\nrounds: 191829"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 781975.6456153465,
            "unit": "iter/sec",
            "range": "stddev: 1.2816230806462106e-7",
            "extra": "mean: 1.2788122054787108 usec\nrounds: 84077"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9ede802eb826dc5c5f4dcdd2748127400f5ebca0",
          "message": "chore: synchronize with pyproject-template c414996 (merges PR #36, addresses #35)\n\nSyncs the following template improvements (dde80f4...c414996; no sync\npoint was recorded, dde80f4 is the commit this project was created from):\n- endavis/pyproject-template#1338 (Dependabot runs Monday 00:01 UTC; the npm ecosystem moves with it)\n- endavis/pyproject-template#1345, #1350 (doit test sizes and divides xdist workers; ADR-9032)\n- endavis/pyproject-template#1346 (doit cleanup removes read-only files on Windows)\n- endavis/pyproject-template#1347 (template-sync: minor bumps in sync, majors via Dependabot)\n- endavis/pyproject-template#1348 (catch a malformed JUnit artifact in doit ci_timings)\n- endavis/pyproject-template#1349 (coverage job may need jobs besides setup)\n- dev-dependency floor bumps; cyclonedx-bom >=9.0.0 matches the lock\n\nKeeps the local web_test dependency of doit test and the src/web cleanup\nentries. Records c414996 as the sync point.\n\nAddresses #35\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sfDPSKXSDeDRHWmsx4\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-30T16:25:50Z",
          "tree_id": "746482c581ecd54c2d3eaf1929391035609c32bb",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/9ede802eb826dc5c5f4dcdd2748127400f5ebca0"
        },
        "date": 1796055996136,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12382916.827889888,
            "unit": "iter/sec",
            "range": "stddev: 1.0548142430999815e-8",
            "extra": "mean: 80.75641740140841 nsec\nrounds: 129300"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13026063.96438142,
            "unit": "iter/sec",
            "range": "stddev: 9.182645627160677e-9",
            "extra": "mean: 76.76916087118937 nsec\nrounds: 136463"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10007211.470898774,
            "unit": "iter/sec",
            "range": "stddev: 1.0742398335793902e-8",
            "extra": "mean: 99.92793725884832 nsec\nrounds: 103983"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3401799.7569638817,
            "unit": "iter/sec",
            "range": "stddev: 4.118568260786255e-8",
            "extra": "mean: 293.9620411086464 nsec\nrounds: 194138"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 774511.8716734131,
            "unit": "iter/sec",
            "range": "stddev: 1.3145710148379947e-7",
            "extra": "mean: 1.2911357934893837 usec\nrounds: 83057"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d402385caff81c48bd3159c1cbdbc376fe3da902",
          "message": "feat: give the menu bar its own background colour (merges PR #38, addresses #37)\n\nThe header had no background, so the page's black showed through and\nmatched the output window. Give it #1e2433 and a 1px bottom border, and\nadd an e2e check that the bar's colour differs from the output panel's.\n\nAddresses #37\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-30T20:26:42Z",
          "tree_id": "e2db077147eb7e1db32d21ff1f2e89653c6bb4f1",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d402385caff81c48bd3159c1cbdbc376fe3da902"
        },
        "date": 1796070442329,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8123465.564862841,
            "unit": "iter/sec",
            "range": "stddev: 1.2669664483415011e-8",
            "extra": "mean: 123.1001709818763 nsec\nrounds: 84161"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 7906695.943871488,
            "unit": "iter/sec",
            "range": "stddev: 3.5595820975979564e-8",
            "extra": "mean: 126.47507974239277 nsec\nrounds: 87093"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5231397.234004252,
            "unit": "iter/sec",
            "range": "stddev: 1.9923382616913056e-8",
            "extra": "mean: 191.15352080319335 nsec\nrounds: 53982"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2044933.2392626002,
            "unit": "iter/sec",
            "range": "stddev: 1.5302228085098273e-7",
            "extra": "mean: 489.0135192680415 nsec\nrounds: 199641"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 452153.1517644332,
            "unit": "iter/sec",
            "range": "stddev: 3.114510732411323e-7",
            "extra": "mean: 2.211640007589705 usec\nrounds: 47441"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "516da883ba6c28bf3918e8c22155500363e07b35",
          "message": "feat: movable data windows that show a proxy topic (merges PR #41, addresses #39)\n\nAdd a Window menu listing the topics from hello.topics as checkable\nitems. Selecting one opens a floating window that subscribes to the\ntopic and renders snapshot and update data generically, with waiting and\nunavailable states. Windows drag and resize by mouse and keyboard, stay\ninside the viewport, and keep open state, position and size per topic in\nlocalStorage, read and written defensively. Geometry is written through\nthe CSSOM so the CSP needs no inline styles. Focus stays on the input\nline. A topic_removed closes its window.\n\nAddresses #39\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-30T20:49:42Z",
          "tree_id": "3a8ff0ac121e23c3d5e86c2aeeca9a297b14d382",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/516da883ba6c28bf3918e8c22155500363e07b35"
        },
        "date": 1796071827463,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7310143.953181044,
            "unit": "iter/sec",
            "range": "stddev: 4.2493464727488273e-8",
            "extra": "mean: 136.79621173052894 nsec\nrounds: 83389"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8291663.205467546,
            "unit": "iter/sec",
            "range": "stddev: 1.1954232119322379e-8",
            "extra": "mean: 120.60306541884107 nsec\nrounds: 84517"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5287235.843913054,
            "unit": "iter/sec",
            "range": "stddev: 1.5772086205288842e-8",
            "extra": "mean: 189.13474441493904 nsec\nrounds: 54072"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2099519.503334007,
            "unit": "iter/sec",
            "range": "stddev: 6.620065161099502e-8",
            "extra": "mean: 476.29945728630486 nsec\nrounds: 184843"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 456604.01529755833,
            "unit": "iter/sec",
            "range": "stddev: 2.1408850567070868e-7",
            "extra": "mean: 2.190081485263162 usec\nrounds: 47022"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "dadb154e029178252877c1c1a94e5e94549716fb",
          "message": "feat: apply provider display hints in data windows (merges PR #42, addresses #40)\n\nRead the optional hello.topic_hints that core added (bastproxy #907) and\napply it generically in data windows: title, ordered and labelled fields\nwith unlisted fields hidden, countdown fields shown as time left, the\nempty text, and open_on_change with a per-topic Auto override stored\nbeside the window position. A topic without hints renders as before.\n\nThe connection gains watch() so a closed window still hears updates,\nand the vendored socket-v1 schema is refreshed to core f183b948.\n\nAddresses #40\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-30T21:10:25Z",
          "tree_id": "aee7a4734f8c88854d3d591a6217cd75efb2c4e6",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/dadb154e029178252877c1c1a94e5e94549716fb"
        },
        "date": 1796073064865,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8348573.452943502,
            "unit": "iter/sec",
            "range": "stddev: 1.0111724919162944e-8",
            "extra": "mean: 119.78094289239613 nsec\nrounds: 88324"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8231435.887150745,
            "unit": "iter/sec",
            "range": "stddev: 1.220538625678413e-8",
            "extra": "mean: 121.48548730859922 nsec\nrounds: 83879"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5401569.628337858,
            "unit": "iter/sec",
            "range": "stddev: 1.3386680463807047e-8",
            "extra": "mean: 185.13137269466515 nsec\nrounds: 54994"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2136440.480594462,
            "unit": "iter/sec",
            "range": "stddev: 6.648078734933468e-8",
            "extra": "mean: 468.0682701358249 nsec\nrounds: 184163"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 450231.67657715175,
            "unit": "iter/sec",
            "range": "stddev: 1.7989793588906332e-7",
            "extra": "mean: 2.221078729072142 usec\nrounds: 46124"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a0e80ccd5645c13b2173b405b1e866b8d47ab14c",
          "message": "feat: hide an auto-opening data window when its data turns empty, and add a per-window menu (merges PR #44, addresses #43)\n\nfeat: hide an auto-opening data window when its data turns empty\n\nA topic whose hints set open_on_change now hides its window when an\nupdate or snapshot is null, {}, [] or undefined, using the same check as\nthe empty text. The watch stays, so the next non-empty update reopens\nit, and the saved open state follows the hide. Auto off, topics without\nopen_on_change and windows the user just opened by hand are unchanged.\nHiding returns focus to the input only if the hidden window held it.\n\nEach data window gets an options menu built on lib/menu/ whose\ncheckable \"Auto open/hide\" item replaces the separate Auto button. The\nstored autoOpen keeps working. connection.watch takes an optional\nsnapshot listener, and the empty check moves to lib/windows/empty.ts.\n\nAddresses #43\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-30T21:47:06Z",
          "tree_id": "1c50e2a0dc576080660c9d5b5e9adfbfa00d3072",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/a0e80ccd5645c13b2173b405b1e866b8d47ab14c"
        },
        "date": 1796075269528,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7858277.9828540115,
            "unit": "iter/sec",
            "range": "stddev: 3.456829631668343e-8",
            "extra": "mean: 127.25434276846676 nsec\nrounds: 79949"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8078086.526074668,
            "unit": "iter/sec",
            "range": "stddev: 1.3487426141524475e-8",
            "extra": "mean: 123.7916921008673 nsec\nrounds: 81780"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5947477.45306335,
            "unit": "iter/sec",
            "range": "stddev: 1.6340946393404154e-8",
            "extra": "mean: 168.13851046798553 nsec\nrounds: 65054"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2253575.2701591253,
            "unit": "iter/sec",
            "range": "stddev: 6.902902297197429e-8",
            "extra": "mean: 443.7393386595825 nsec\nrounds: 198138"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 453661.826229133,
            "unit": "iter/sec",
            "range": "stddev: 1.7477992032169878e-7",
            "extra": "mean: 2.2042850911924106 usec\nrounds: 47482"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d90a678d5be84971cd885e20e743c3139f657061",
          "message": "chore: update cross-spawn to 7.1.2 for GHSA-ghv9-86vm-4v8m (merges PR #55, addresses #54)\n\nnpm audit reports a critical advisory on cross-spawn 7.0.0 to 7.0.6,\nwhich eslint pulls in. The audit gate failed the lint job on every\npull request. eslint requires ^7.0.6, so only the lockfile changes.\n\nAddresses #54\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-01T11:35:35Z",
          "tree_id": "412b83b2e50b84798547619a296036fe456237f2",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d90a678d5be84971cd885e20e743c3139f657061"
        },
        "date": 1796124983425,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12564742.78461194,
            "unit": "iter/sec",
            "range": "stddev: 9.474609558431223e-9",
            "extra": "mean: 79.58778123374731 nsec\nrounds: 131510"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13248340.525037091,
            "unit": "iter/sec",
            "range": "stddev: 8.995102136295626e-9",
            "extra": "mean: 75.48115162877733 nsec\nrounds: 138543"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9826108.998346556,
            "unit": "iter/sec",
            "range": "stddev: 1.1194285106350842e-8",
            "extra": "mean: 101.76968321522492 nsec\nrounds: 101678"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3491186.053962255,
            "unit": "iter/sec",
            "range": "stddev: 4.332391630480262e-8",
            "extra": "mean: 286.43560799776594 nsec\nrounds: 194025"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 765359.1132969086,
            "unit": "iter/sec",
            "range": "stddev: 1.424039344111861e-7",
            "extra": "mean: 1.3065761975346943 usec\nrounds: 81773"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "969f2ad7abd152cccefb217723f6decad8951733",
          "message": "fix: keep window menu items on one line and leave out options that do not apply (merges PR #53, addresses #52)\n\nfix: keep window menu items on one line and omit options that do not apply\n\nThe per-window menu wrapped \"Auto open/hide\" onto two lines, and windows\nwhose provider hints lack open_on_change (gq, cp) showed the item\ndisabled. Menu items now use white-space: nowrap, and DataWindow leaves\nthe Auto item out when it does not apply.\n\nAddresses #52\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-01T11:38:21Z",
          "tree_id": "fcac180babc071ec87ba9f3a8bdd7fef5ff3521f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/969f2ad7abd152cccefb217723f6decad8951733"
        },
        "date": 1796125138230,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8188681.110370372,
            "unit": "iter/sec",
            "range": "stddev: 1.71201702412586e-8",
            "extra": "mean: 122.1197878536963 nsec\nrounds: 84517"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8419011.130467739,
            "unit": "iter/sec",
            "range": "stddev: 1.2614991359943497e-8",
            "extra": "mean: 118.77879533631673 nsec\nrounds: 88091"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5289499.900733526,
            "unit": "iter/sec",
            "range": "stddev: 1.884197461656581e-8",
            "extra": "mean: 189.05378934997694 nsec\nrounds: 54574"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2083606.4554685946,
            "unit": "iter/sec",
            "range": "stddev: 8.081725409375078e-8",
            "extra": "mean: 479.9370809086422 nsec\nrounds: 198847"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 466212.9487047616,
            "unit": "iter/sec",
            "range": "stddev: 2.1760414667010258e-7",
            "extra": "mean: 2.1449425692233817 usec\nrounds: 47781"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "461e3a8ff813af136a9974fb696ea49a78563455",
          "message": "feat: a window framework with shading to the titlebar and tabs (merges PR #56, addresses #45)\n\nSplit the data window into a shared WindowShell (titlebar, menu, shade,\nclose, drag, resize, keyboard, tab bar, content slot) and DataWindow\n(topic subscription and content). Shading shrinks a window to its\ntitlebar and is saved with its geometry. Content declares tabs through\na small WindowTabs API; the active tab is saved per window. Per-window\nstate now goes through one store, ready for saved layouts. Saved records\ngain optional shaded and activeTab fields; old records still load.\n\nAddresses #45\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-01T12:47:10Z",
          "tree_id": "374d4ea38faab9b5c3a384a5634ea4356968b5a8",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/461e3a8ff813af136a9974fb696ea49a78563455"
        },
        "date": 1796129273243,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8961361.397611214,
            "unit": "iter/sec",
            "range": "stddev: 1.8176620298689128e-8",
            "extra": "mean: 111.59018765458617 nsec\nrounds: 95548"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9153195.554806573,
            "unit": "iter/sec",
            "range": "stddev: 2.4252371060066597e-8",
            "extra": "mean: 109.25146240045912 nsec\nrounds: 97381"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6972285.041240549,
            "unit": "iter/sec",
            "range": "stddev: 1.3564819112174814e-8",
            "extra": "mean: 143.4250025759237 nsec\nrounds: 71819"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2532819.0555294114,
            "unit": "iter/sec",
            "range": "stddev: 5.446207836340481e-8",
            "extra": "mean: 394.81699169030423 nsec\nrounds: 195810"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 535960.890118386,
            "unit": "iter/sec",
            "range": "stddev: 3.378356487050066e-7",
            "extra": "mean: 1.865807782689357 usec\nrounds: 59067"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c67b010e517d783eb09513fd6a03877bf3198a7e",
          "message": "feat: render provider views with text, tables and tabs in data windows (merges PR #57, addresses #46)\n\nAdd a generic view renderer under src/lib/view/ and plug it into the\ndata window's content slot. A topic value that is an object with\ntype \"view\" and v 1 is rendered as a view; the protocol is unchanged.\n\n- text lines of colour spans with bold, italic, underline, alignment\n- tables with headers, alignment, widths (via CSSOM), header/footer rows\n- header and footer lines; top-level tabs feed the window tab bar,\n  other tabs get an in-content tab strip\n- links run their command through the socket call and show the reply\n  or the proxy's refusal message\n- text is always rendered as text; unknown nodes are skipped with a\n  console warning\n- vendor view-v1.schema.json and the example views from core f90889c8\n\nAddresses #46\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T08:26:08Z",
          "tree_id": "e9cb4d60ac50c7b7af0bde6f61368ee723fb4a4b",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/c67b010e517d783eb09513fd6a03877bf3198a7e"
        },
        "date": 1796200013912,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10285420.773496568,
            "unit": "iter/sec",
            "range": "stddev: 9.943050962631687e-9",
            "extra": "mean: 97.22499662598113 nsec\nrounds: 105219"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10230889.92841814,
            "unit": "iter/sec",
            "range": "stddev: 1.413023051131851e-8",
            "extra": "mean: 97.74320777533924 nsec\nrounds: 104998"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8016110.43399709,
            "unit": "iter/sec",
            "range": "stddev: 2.9725763450918613e-8",
            "extra": "mean: 124.74878037594199 nsec\nrounds: 82796"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2822355.3622221607,
            "unit": "iter/sec",
            "range": "stddev: 1.0741782277356382e-7",
            "extra": "mean: 354.31399368953225 nsec\nrounds: 188041"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 586464.3191207394,
            "unit": "iter/sec",
            "range": "stddev: 3.178382278255872e-7",
            "extra": "mean: 1.705133573171607 usec\nrounds: 62681"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "38065b4ab8ade3d27903489148e4949273949cee",
          "message": "feat: render countdown spans in views (merges PR #60, addresses #59)\n\nRe-vendor view-v1.schema.json and the example views from core\n06a06fc2, including the new countdown example. A span with a valid\ncountdown shows the time left in its format (auto, mm:ss, h:mm:ss),\nticks once a second and shows its text after the end time. One shared\nclock store drives every countdown and stops when none is mounted.\n\nAddresses #59\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T09:00:37Z",
          "tree_id": "6a62e4edab2f1df692dbd4b4f77e14d85d0de0c0",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/38065b4ab8ade3d27903489148e4949273949cee"
        },
        "date": 1796202079360,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9185267.808008315,
            "unit": "iter/sec",
            "range": "stddev: 1.2916110560620097e-8",
            "extra": "mean: 108.86998843170743 nsec\nrounds: 95951"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9349825.552375285,
            "unit": "iter/sec",
            "range": "stddev: 1.5093278637857388e-8",
            "extra": "mean: 106.9538671495271 nsec\nrounds: 99691"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6377101.436638411,
            "unit": "iter/sec",
            "range": "stddev: 3.809510331157303e-8",
            "extra": "mean: 156.81105435373698 nsec\nrounds: 69066"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2504616.209057697,
            "unit": "iter/sec",
            "range": "stddev: 8.14849735784923e-8",
            "extra": "mean: 399.2627678378822 nsec\nrounds: 192087"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 547968.9546868196,
            "unit": "iter/sec",
            "range": "stddev: 2.2530316711201049e-7",
            "extra": "mean: 1.8249209037244263 usec\nrounds: 58425"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "bb84e179b2c41ba7dfdf6d3e3844fe7960bc6689",
          "message": "feat: monospace for window content and one interface font for the chrome (merges PR #62, addresses #61)\n\nDefine --font-content (monospace) and --font-interface (system sans-serif)\nonce on :root. The output panel, input line and data window bodies use the\ncontent font; menus, dialogs, titlebars and tabs use the interface font.\nFont sizes are unchanged. Add e2e tests for the computed font families.\n\nAddresses #61\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T09:52:14Z",
          "tree_id": "5f3a0bad10bb112a601a1b4fa82aebdcf8048ecb",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/bb84e179b2c41ba7dfdf6d3e3844fe7960bc6689"
        },
        "date": 1796205172862,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 17165799.617452957,
            "unit": "iter/sec",
            "range": "stddev: 7.640639251171379e-9",
            "extra": "mean: 58.25536953042791 nsec\nrounds: 173071"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 17027394.08707061,
            "unit": "iter/sec",
            "range": "stddev: 6.233430212781209e-9",
            "extra": "mean: 58.72889268237051 nsec\nrounds: 174277"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12214586.81181878,
            "unit": "iter/sec",
            "range": "stddev: 9.85402132347808e-9",
            "extra": "mean: 81.86932684717624 nsec\nrounds: 127861"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4617574.616217771,
            "unit": "iter/sec",
            "range": "stddev: 4.1961036743595056e-8",
            "extra": "mean: 216.56390705367622 nsec\nrounds: 48996"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 884760.6495201079,
            "unit": "iter/sec",
            "range": "stddev: 1.2208276104350803e-7",
            "extra": "mean: 1.1302491815638473 usec\nrounds: 92799"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8216b01806eb95cd60608103b408dd20180688fc",
          "message": "feat: show the proxy's output replay after a page reload (merges PR #64, addresses #63)\n\nHandle the replay server message from core 8ed6423b: the first replay\nof a connection replaces the output lines, later ones append, and no\nreplay or an empty one leaves them alone, so a reconnect does not\nduplicate lines. Re-vendor socket-v1.schema.json from that commit.\n\nAddresses #63\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T14:15:23Z",
          "tree_id": "db7aa7e408d281c2dd70b639f1504158e5d5b382",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/8216b01806eb95cd60608103b408dd20180688fc"
        },
        "date": 1796220973999,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12826900.045417301,
            "unit": "iter/sec",
            "range": "stddev: 1.2379624780688008e-8",
            "extra": "mean: 77.96115947416871 nsec\nrounds: 129921"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13175436.503453592,
            "unit": "iter/sec",
            "range": "stddev: 1.26552118612746e-8",
            "extra": "mean: 75.8988136550828 nsec\nrounds: 137970"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9865103.849633034,
            "unit": "iter/sec",
            "range": "stddev: 1.0691246951538703e-8",
            "extra": "mean: 101.36740730176889 nsec\nrounds: 101782"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3482501.667311208,
            "unit": "iter/sec",
            "range": "stddev: 5.653577585582296e-8",
            "extra": "mean: 287.1498984154361 nsec\nrounds: 192865"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 780511.7297094829,
            "unit": "iter/sec",
            "range": "stddev: 1.7424111668003477e-7",
            "extra": "mean: 1.281210726163223 usec\nrounds: 84168"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "7286a63bd41373da94eadd54ec1b525305a99d2b",
          "message": "feat: change a data window's font from its menu (merges PR #65, addresses #47)\n\nAdd per-window font family and size entries to the window menu. The\nchoice is stored in the window's record and state (so it goes into saved\nlayouts), validated on load, and applied to the window body through the\nCSSOM to stay within the strict CSP.\n\nAddresses #47\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T20:26:50Z",
          "tree_id": "6f68f15d72a9a0bad44330e9536594701ceb33d6",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/7286a63bd41373da94eadd54ec1b525305a99d2b"
        },
        "date": 1796243253321,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15128199.522951314,
            "unit": "iter/sec",
            "range": "stddev: 8.897296415731508e-9",
            "extra": "mean: 66.1017194070503 nsec\nrounds: 153140"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 14696840.777758766,
            "unit": "iter/sec",
            "range": "stddev: 1.5299653803092445e-8",
            "extra": "mean: 68.04183396429895 nsec\nrounds: 155063"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11029382.653488915,
            "unit": "iter/sec",
            "range": "stddev: 1.101991576985853e-8",
            "extra": "mean: 90.6669059744401 nsec\nrounds: 112310"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3779846.1022517523,
            "unit": "iter/sec",
            "range": "stddev: 3.580351786818863e-8",
            "extra": "mean: 264.56103580626575 nsec\nrounds: 192382"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 790168.9115754709,
            "unit": "iter/sec",
            "range": "stddev: 9.485549547832507e-8",
            "extra": "mean: 1.2655521944113939 usec\nrounds: 84624"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9000331506cc60711a35a504a5b217654639d911",
          "message": "feat: bring data windows to the front or send them to the back (merges PR #67, addresses #48)\n\nEach data window keeps a saved stacking layer. Clicking or focusing a\nwindow raises it, and the window menu gains \"Bring to front\" and \"Send\nto back\". The order is saved per window and restored on load. Windows\nsit in one stacking band above the output panel and below menus and\ndialogs.\n\nAddresses #48\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T20:45:20Z",
          "tree_id": "30fecc142ec1dfc1cd67b364ddc8bcec50408b3b",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/9000331506cc60711a35a504a5b217654639d911"
        },
        "date": 1796244367566,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8147978.715677278,
            "unit": "iter/sec",
            "range": "stddev: 1.636686125550753e-8",
            "extra": "mean: 122.72982476941557 nsec\nrounds: 84232"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8316827.837865529,
            "unit": "iter/sec",
            "range": "stddev: 1.1830507862271705e-8",
            "extra": "mean: 120.23815083043065 nsec\nrounds: 86044"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5309402.448086097,
            "unit": "iter/sec",
            "range": "stddev: 1.6665691403408917e-8",
            "extra": "mean: 188.34511223771977 nsec\nrounds: 56042"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2128282.252105223,
            "unit": "iter/sec",
            "range": "stddev: 7.098125451702708e-8",
            "extra": "mean: 469.8624907532048 nsec\nrounds: 183824"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 455426.3834997921,
            "unit": "iter/sec",
            "range": "stddev: 2.010303139309232e-7",
            "extra": "mean: 2.1957445511069222 usec\nrounds: 47193"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5296fa449f75b909f64a0f95c1535f9c08ab768a",
          "message": "feat: a data window can size its width to its longest row (merges PR #68, addresses #66)\n\nAdd an \"Auto-size width\" toggle to each data window's Menu. When on, the\nwindow width follows the widest rendered body row, re-measured when the\ncontent, font or viewport changes, clamped to the minimum window size and\nthe viewport. A manual width resize turns it off. The option is stored in\nthe window record and an invalid stored value is dropped on load.\n\nAddresses #66\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T21:04:27Z",
          "tree_id": "06a8b900a23da2817dec83b18137caa09dbb1af0",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/5296fa449f75b909f64a0f95c1535f9c08ab768a"
        },
        "date": 1796245502659,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16212696.553911207,
            "unit": "iter/sec",
            "range": "stddev: 6.822843297610401e-9",
            "extra": "mean: 61.68005406594479 nsec\nrounds: 161839"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15944091.724154772,
            "unit": "iter/sec",
            "range": "stddev: 5.9477715051029794e-9",
            "extra": "mean: 62.719157497384 nsec\nrounds: 165044"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11863522.20989748,
            "unit": "iter/sec",
            "range": "stddev: 8.911734334680141e-9",
            "extra": "mean: 84.29199881007696 nsec\nrounds: 121037"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4608837.100605864,
            "unit": "iter/sec",
            "range": "stddev: 1.4513113658911177e-8",
            "extra": "mean: 216.97447277286994 nsec\nrounds: 47617"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 815625.9263193003,
            "unit": "iter/sec",
            "range": "stddev: 6.309696058743379e-7",
            "extra": "mean: 1.2260522473981792 usec\nrounds: 86678"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9b0a9a910866889a76e4d7597d19aba4f1c62ac4",
          "message": "fix: batch output lines per frame so a full panel scrolls smoothly (merges PR #74, addresses #73)\n\n* fix: batch output lines per frame so a full panel scrolls smoothly\n\nWith 5000 lines in the panel, every live output line copied the whole\nline array, re-diffed the keyed list and forced a layout of the whole\npanel through scrollToEnd, so frames took 80-100 ms while pinned.\n\ncreateLineStore now collects pushed lines and publishes them once per\nanimation frame (subscribing flushes pending lines; append, replace and\nclear stay immediate). .line uses content-visibility: auto so off-screen\nlines skip layout. A new e2e spec streams 300 lines into a 5000-line\npanel and asserts p95 frame time under 50 ms.\n\nMeasured p95 frame time while pinned: 116.7 ms before, 33.4 ms after.\nThe issue's 20 ms target is not met; the owner accepted this.\n\nAddresses #73\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* fix: assert per-frame batching, not frame times, in the output e2e spec\n\nThe frame-time assertion was flaky on a busy machine: gaps come in 16.7\nms steps over about 40 frames, so one slow frame moved p95 across the\nlimit. The spec now asserts what the fix does: all streamed lines reach\nthe DOM in at most one update and one scroll to the end per frame, the\n5000-line cap holds, the panel stays pinned and no CSP error occurs.\nFrame times are still logged.\n\nAddresses #73\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-02T23:52:25Z",
          "tree_id": "004d515e273dc820eecce9d93c14e89fa1ccac7c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/9b0a9a910866889a76e4d7597d19aba4f1c62ac4"
        },
        "date": 1796255588955,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10070474.648285175,
            "unit": "iter/sec",
            "range": "stddev: 1.0135428501743672e-8",
            "extra": "mean: 99.3001854356768 nsec\nrounds: 96853"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10297158.016548526,
            "unit": "iter/sec",
            "range": "stddev: 1.0087430093652639e-8",
            "extra": "mean: 97.11417445404874 nsec\nrounds: 103477"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7372750.904449703,
            "unit": "iter/sec",
            "range": "stddev: 4.464716216536173e-8",
            "extra": "mean: 135.63458374763027 nsec\nrounds: 78438"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2697676.8868523194,
            "unit": "iter/sec",
            "range": "stddev: 1.1761648863859629e-7",
            "extra": "mean: 370.689316008787 nsec\nrounds: 197707"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 588740.2837276118,
            "unit": "iter/sec",
            "range": "stddev: 1.220753383197555e-7",
            "extra": "mean: 1.6985418318388126 usec\nrounds: 61905"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "b7cb46ec44a49c0208a645b790e67ad3fac15788",
          "message": "feat: resume the session after an automatic reconnect (merges PR #75, addresses #72)\n\nOn an automatic reconnect the client now opens /ws?resume=<record>, where\nthe record is the last output line it received (32 lowercase hex only).\nA replay marked resumed:true appends only the missed lines, skipping any\nalready shown, so the panel keeps its lines and the user's scroll\nposition. resumed:false or absent replaces the panel as before. A page\nload or connect() after close() starts fresh with no resume id.\n\nRe-vendors the socket schema from core (optional resumed on replay) and\nupdates types, docs, unit tests and an e2e test.\n\nAddresses #72\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T00:44:16Z",
          "tree_id": "16528f32dd82deeb97630450179d58074961caee",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/b7cb46ec44a49c0208a645b790e67ad3fac15788"
        },
        "date": 1796258693873,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9483718.422626449,
            "unit": "iter/sec",
            "range": "stddev: 1.334274894914429e-8",
            "extra": "mean: 105.44387290265594 nsec\nrounds: 99246"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9854036.95168823,
            "unit": "iter/sec",
            "range": "stddev: 9.847302138568364e-9",
            "extra": "mean: 101.48125127830744 nsec\nrounds: 102607"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6564632.552150949,
            "unit": "iter/sec",
            "range": "stddev: 2.839231703516188e-8",
            "extra": "mean: 152.3314507028033 nsec\nrounds: 69911"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2643607.966302236,
            "unit": "iter/sec",
            "range": "stddev: 4.7597120646688696e-8",
            "extra": "mean: 378.27091336797434 nsec\nrounds: 198926"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 583900.4582803558,
            "unit": "iter/sec",
            "range": "stddev: 1.5152040710392985e-7",
            "extra": "mean: 1.7126206801500006 usec\nrounds: 61721"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "7b23a3fc711a38cc8bd958d30d61dee59f80a9c1",
          "message": "feat: auto-size also fits a data window's height to its rows (merges PR #76, addresses #69)\n\nThe window Menu option now fits the height to the rendered body as well\nas the width, on the same triggers (content, font, viewport). The height\nis clamped to the viewport and the minimum window size, and a shaded\nwindow is not resized. A manual resize that changes the width or the\nheight, or Shift with any arrow, turns the option off. The Menu entry is\nrenamed \"Auto-size\"; the stored autoWidth field is unchanged, so saved\nwindows keep their setting.\n\nAddresses #69\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T08:03:30Z",
          "tree_id": "01a64752ff6f27175b4566d469240e87b6d8e5bc",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/7b23a3fc711a38cc8bd958d30d61dee59f80a9c1"
        },
        "date": 1796285054067,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9407453.19072095,
            "unit": "iter/sec",
            "range": "stddev: 1.3600647833529141e-8",
            "extra": "mean: 106.29869527135688 nsec\nrounds: 100473"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9657454.949357647,
            "unit": "iter/sec",
            "range": "stddev: 1.2144335138221813e-8",
            "extra": "mean: 103.54694950624788 nsec\nrounds: 101082"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6614680.605242687,
            "unit": "iter/sec",
            "range": "stddev: 1.3347023069229915e-8",
            "extra": "mean: 151.17887917481858 nsec\nrounds: 69315"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2548240.206514824,
            "unit": "iter/sec",
            "range": "stddev: 8.829903088122877e-8",
            "extra": "mean: 392.4276830117517 nsec\nrounds: 197864"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 550211.6666287289,
            "unit": "iter/sec",
            "range": "stddev: 3.794496909938879e-7",
            "extra": "mean: 1.817482362973555 usec\nrounds: 61558"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d6676706cf4dce0afd82eef7ce662b2ad8360205",
          "message": "feat: group a window's font entries under Font, with Type and Size submenus (merges PR #77, addresses #70)\n\n* feat: add nested submenu support to the shared Menu component\n\nMenu items can now carry their own items instead of select. A group\nrenders as a menuitem with aria-haspopup and aria-expanded and opens a\nnested role=\"menu\" list. Right, Enter and Space open it; Left and Escape\nclose it and return focus to the parent; Up and Down move within it;\nselecting a leaf closes the whole Menu. Submenus flip to the other side\nnear the viewport edge through classes, with no inline styles.\n\nFirst part of #70. The window Menu's font entries are not regrouped yet.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: group a window's font entries under Font, with Type and Size submenus\n\nThe window Menu now shows one Font entry. Font > Type lists Default and\nthe families with the current one checked; Font > Size has Larger,\nSmaller and Default with the same 50-200 percent limits. Type > Default\nclears only the family and Size > Default clears only the size.\n\nA submenu opened from a list that flipped to the left now opens on the\nsame side, so it no longer covers its parent's list.\n\nAdds unit tests, e2e tests for corner placement and Enter, Space and\nArrow keys on a group in a real browser, and an axe check with the\nsubmenu open. Updates the web client docs.\n\nSecond part of #70.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T08:09:20Z",
          "tree_id": "0803fc47222c5640136938bd9cda8c2c6977c26e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d6676706cf4dce0afd82eef7ce662b2ad8360205"
        },
        "date": 1796285396844,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16248422.675506854,
            "unit": "iter/sec",
            "range": "stddev: 5.555148336742354e-9",
            "extra": "mean: 61.54443541817858 nsec\nrounds: 165317"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 16471937.59562783,
            "unit": "iter/sec",
            "range": "stddev: 1.2944307560928672e-8",
            "extra": "mean: 60.709312076645524 nsec\nrounds: 169234"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12261544.067782143,
            "unit": "iter/sec",
            "range": "stddev: 4.0348005588518124e-8",
            "extra": "mean: 81.55579708982599 nsec\nrounds: 128668"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4709639.516612219,
            "unit": "iter/sec",
            "range": "stddev: 1.4447547339796906e-8",
            "extra": "mean: 212.33047592553945 nsec\nrounds: 48495"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 867557.73051027,
            "unit": "iter/sec",
            "range": "stddev: 1.8741277141452432e-7",
            "extra": "mean: 1.152661044714375 usec\nrounds: 92791"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "43b9a9c1af783ded102c37cc2ac714c5a87e51ff",
          "message": "feat: record and show why the connection to the proxy closed (merges PR #79, addresses #71)\n\nLog every web socket close to the console (code, reason, wasClean, open\nduration, reconnect delay) and keep the last close in the connection\nstore. The status indicator shows it as a tooltip, so it stays visible\nafter the client reconnects. Add descriptions for codes 1000, 1005, 1006\nand 4001.\n\nAddresses #71\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T09:16:35Z",
          "tree_id": "521dc117d0281c588384db0c7dfd8ae8e0be645b",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/43b9a9c1af783ded102c37cc2ac714c5a87e51ff"
        },
        "date": 1796289435794,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10123975.20263463,
            "unit": "iter/sec",
            "range": "stddev: 9.115488728145353e-9",
            "extra": "mean: 98.77542960987925 nsec\nrounds: 102628"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10024419.614808315,
            "unit": "iter/sec",
            "range": "stddev: 2.3321440836538883e-8",
            "extra": "mean: 99.75639871686693 nsec\nrounds: 104124"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8198501.415077453,
            "unit": "iter/sec",
            "range": "stddev: 2.3568894845568613e-8",
            "extra": "mean: 121.97351069074038 nsec\nrounds: 87131"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2996955.9880852783,
            "unit": "iter/sec",
            "range": "stddev: 4.57661750851981e-8",
            "extra": "mean: 333.6719004134888 nsec\nrounds: 194288"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 639683.258040532,
            "unit": "iter/sec",
            "range": "stddev: 1.3591738972286058e-7",
            "extra": "mean: 1.5632736787002752 usec\nrounds: 64009"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "7bff7da7a8afdafec24cf53dc448a8af804c7167",
          "message": "feat: link the proxy's page index and data index from the Help menu (merges PR #80, addresses #78)\n\nAdd Proxy pages and Data index entries after About in the Help menu.\nEach opens the proxy's / or /data/ on the current origin in a new tab\nwith noopener, then returns the focus to the input.\n\nAddresses #78\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T12:21:44Z",
          "tree_id": "ce3d7ebd641d37c12bc83976b74a50a99544c1aa",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/7bff7da7a8afdafec24cf53dc448a8af804c7167"
        },
        "date": 1796300551069,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8088722.585872087,
            "unit": "iter/sec",
            "range": "stddev: 1.2488444589983465e-8",
            "extra": "mean: 123.6289153675042 nsec\nrounds: 85310"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8308099.125132805,
            "unit": "iter/sec",
            "range": "stddev: 1.549121398696308e-8",
            "extra": "mean: 120.36447627049887 nsec\nrounds: 86791"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 4766571.712588462,
            "unit": "iter/sec",
            "range": "stddev: 5.749621893135264e-8",
            "extra": "mean: 209.79438898590598 nsec\nrounds: 53894"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2141159.6413405132,
            "unit": "iter/sec",
            "range": "stddev: 1.3897372037848145e-7",
            "extra": "mean: 467.0366378538366 nsec\nrounds: 185564"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 458062.4187388475,
            "unit": "iter/sec",
            "range": "stddev: 2.2828378062158523e-7",
            "extra": "mean: 2.1831085875877636 usec\nrounds: 47918"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e1d2cfa5362b5b31f32dcf5717f119268864c22c",
          "message": "fix: keep auto-size from shrinking a window below its title bar (merges PR #82, addresses #81)\n\nAuto-size measured only the body, so a window with a long title and\nshort content shrank until the title was cut and the Menu, Shade and\nClose buttons wrapped onto a second line.\n\nAdd measureTitleWidth, which measures the title bar's one-line width\nthrough the CSSOM like measureWidth does the body, and fit to the\nlarger of the two. The window also refits when its title changes.\nManual resizing is unchanged.\n\nAddresses #81\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T13:43:11Z",
          "tree_id": "3a06a1653946981ee2cb0bd84e68004c79556f61",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/e1d2cfa5362b5b31f32dcf5717f119268864c22c"
        },
        "date": 1796305435016,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8140887.46702875,
            "unit": "iter/sec",
            "range": "stddev: 1.4081505715574919e-8",
            "extra": "mean: 122.83673052232703 nsec\nrounds: 83313"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8170156.10935195,
            "unit": "iter/sec",
            "range": "stddev: 3.248521325928421e-8",
            "extra": "mean: 122.39668209709633 nsec\nrounds: 86193"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5231877.63136416,
            "unit": "iter/sec",
            "range": "stddev: 1.201480720739983e-7",
            "extra": "mean: 191.13596885469582 nsec\nrounds: 54069"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2138049.0379069676,
            "unit": "iter/sec",
            "range": "stddev: 8.097932998173352e-8",
            "extra": "mean: 467.71611982246435 nsec\nrounds: 186220"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 450968.77730021597,
            "unit": "iter/sec",
            "range": "stddev: 3.1115065116961635e-7",
            "extra": "mean: 2.217448414026869 usec\nrounds: 47195"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8cac624b667080253b3b551c68b61d505ccad595",
          "message": "fix: keep the output panel pinned when wrapped lines grow the layout (merges PR #84, addresses #83)\n\nWith content-visibility on each line, scrollToEnd measured unrendered\nlines at the 1.3em estimate. When wrapped lines were then laid out at\ntheir real height, scrollHeight grew, the scroll event saw a gap over\n4 px and unpinned the panel, showing Jump to newest without any user\nscroll.\n\nThe panel now unpins only when scrollTop moves up from the last\nposition it set or saw. A follow-up frame re-scrolls once if layout\ngrew after a scroll, and a ResizeObserver keeps a pinned panel at the\nbottom on resize. content-visibility and the per-frame batching stay.\n\nAddresses #83\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T14:17:37Z",
          "tree_id": "d524a3750214450e0940b56e88c7c5542687c6e0",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/8cac624b667080253b3b551c68b61d505ccad595"
        },
        "date": 1796307520811,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10025204.84655753,
            "unit": "iter/sec",
            "range": "stddev: 1.3287295089817986e-8",
            "extra": "mean: 99.7485852215161 nsec\nrounds: 100362"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10483299.259241812,
            "unit": "iter/sec",
            "range": "stddev: 1.025980140544912e-8",
            "extra": "mean: 95.38981720076579 nsec\nrounds: 106565"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8128924.7205822095,
            "unit": "iter/sec",
            "range": "stddev: 1.0914878222569421e-8",
            "extra": "mean: 123.01750039190645 nsec\nrounds: 82933"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2785963.389045926,
            "unit": "iter/sec",
            "range": "stddev: 4.5112164551808924e-8",
            "extra": "mean: 358.94226174395544 nsec\nrounds: 184570"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 571210.961247365,
            "unit": "iter/sec",
            "range": "stddev: 3.133763825712777e-7",
            "extra": "mean: 1.750666685065496 usec\nrounds: 61600"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a4989920e6d0a9ebc973d996f9a15c7b64d59463",
          "message": "feat: shorten the window menu button to M with its down arrow (merges PR #86, addresses #85)\n\nThe window title bar's menu button showed \"Menu ▾\", which takes title-bar\nwidth the window title needs. It now shows \"M ▾\" with a \"Menu\" tooltip\n(new optional title prop on Menu.svelte). The accessible name becomes\n\"M: Menu for <title>\" so it starts with the visible \"M\", which axe's\nlabel-content-name-mismatch rule requires. Menu bar menus are unchanged.\n\nAddresses #85\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T14:59:09Z",
          "tree_id": "13bf712ab63a357d05598ba88de40e0ecaa65a71",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/a4989920e6d0a9ebc973d996f9a15c7b64d59463"
        },
        "date": 1796309992841,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 13696570.320016652,
            "unit": "iter/sec",
            "range": "stddev: 7.0229208351731265e-9",
            "extra": "mean: 73.01097841541868 nsec\nrounds: 141443"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13967497.868393032,
            "unit": "iter/sec",
            "range": "stddev: 6.9425010335575704e-9",
            "extra": "mean: 71.59478450774594 nsec\nrounds: 146757"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10581763.204329178,
            "unit": "iter/sec",
            "range": "stddev: 9.669887148272497e-9",
            "extra": "mean: 94.50220919618414 nsec\nrounds: 108673"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3739754.8298975145,
            "unit": "iter/sec",
            "range": "stddev: 3.193518897531423e-8",
            "extra": "mean: 267.39720796815027 nsec\nrounds: 196040"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 803772.0014881607,
            "unit": "iter/sec",
            "range": "stddev: 1.0520335893803914e-7",
            "extra": "mean: 1.2441339063173744 usec\nrounds: 87146"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8d79ef6b71fba7c5898f6605b2781a558077f450",
          "message": "feat: centre a view in its window when the view asks for it (merges PR #88, addresses #87)\n\nA view root with \"center\": true is drawn as one block centred\nhorizontally and vertically in the data window. Lines keep their\ncolumns relative to each other. A block larger than the window scrolls\nand starts with its middle in view. Views without the flag are\nunchanged, and auto-size measures the block as before.\n\nAddresses #87\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-03T16:16:43Z",
          "tree_id": "613cae3dd2fc974869e48b299f4a305cec52d7de",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/8d79ef6b71fba7c5898f6605b2781a558077f450"
        },
        "date": 1796314658042,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10876251.444211561,
            "unit": "iter/sec",
            "range": "stddev: 1.5365889308532215e-8",
            "extra": "mean: 91.94344256652957 nsec\nrounds: 104669"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10765272.896038989,
            "unit": "iter/sec",
            "range": "stddev: 1.4352114011672796e-8",
            "extra": "mean: 92.8912819635017 nsec\nrounds: 111025"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8138215.354393125,
            "unit": "iter/sec",
            "range": "stddev: 1.8670689118469154e-8",
            "extra": "mean: 122.87706290055175 nsec\nrounds: 84689"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2952307.503429203,
            "unit": "iter/sec",
            "range": "stddev: 4.635533011992059e-8",
            "extra": "mean: 338.7181040045682 nsec\nrounds: 190549"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 616608.2202170359,
            "unit": "iter/sec",
            "range": "stddev: 1.2432043077278703e-7",
            "extra": "mean: 1.6217753302867366 usec\nrounds: 64338"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "112d92f06e384667486af1905cc7d05de9364dd8",
          "message": "feat: save and load named window layouts (merges PR #90, addresses #49)\n\n* feat: save and load named window layouts\n\nAdd a Layouts submenu to the Window menu backed by the proxy's\nplugins.web.layouts store. The client gains a request/response\nchannel, re-vendors the socket schema, and captures and applies the\nexisting window records. A browser with no saved window state loads\nthe default layout at startup. View-only sessions see only Load, and\nthe submenu is hidden when the plugin is not loaded.\n\nAddresses #49\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: read view-only from hello instead of probing with a save request\n\nCore now sends a required view_only boolean in hello\n(endavis/bastproxy#956). The client re-vendors the socket schema from\ncore 42e2278c, adds view_only to HelloMessage and the parser, and keeps\nit on the connection state. The layouts menu takes view-only from there.\nWhether the layouts plugin is present is now checked with a\nweb.layouts.list request, so the client never sends a write request as a\nprobe.\n\nWith the owner's approval, the hello fixtures in App.test.ts,\nconnection.test.ts, types.test.ts and e2e/smoke.spec.ts gain\nview_only: false. As a result, this client refuses a proxy older than\n#956.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T07:38:53Z",
          "tree_id": "f0e44b696e94f07e35ff097fb8c46a1beb47d598",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/112d92f06e384667486af1905cc7d05de9364dd8"
        },
        "date": 1796369972061,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16390574.087600997,
            "unit": "iter/sec",
            "range": "stddev: 1.9947670533361782e-8",
            "extra": "mean: 61.010675688075594 nsec\nrounds: 167533"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15915119.673802622,
            "unit": "iter/sec",
            "range": "stddev: 1.4227742578206177e-8",
            "extra": "mean: 62.83333210783634 nsec\nrounds: 165865"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11903077.549790755,
            "unit": "iter/sec",
            "range": "stddev: 2.985588674421686e-8",
            "extra": "mean: 84.01188649044624 nsec\nrounds: 120149"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4464968.589548961,
            "unit": "iter/sec",
            "range": "stddev: 8.177650328862275e-8",
            "extra": "mean: 223.9657412911425 nsec\nrounds: 49090"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 866764.4355597709,
            "unit": "iter/sec",
            "range": "stddev: 2.21739426788006e-7",
            "extra": "mean: 1.1537160028424371 usec\nrounds: 90359"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "4c5a27fb9bd62d61fa559191a0a31793538d0c6c",
          "message": "chore: re-vendor the view schema from core main (merges PR #91, addresses #89)\n\nCopy core's view-v1.schema.json (core 46ed1c0a) and update its source\nrecord. The only change is the view-root `center` boolean, which the\nclient's view parser already handles (#87, #88). The byte-for-byte test\npasses with BASTPROXY_CORE_DIR set to core's main.\n\nAddresses #89\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T13:45:32Z",
          "tree_id": "b309a92d0bcc76d81a4a919576964f4fde28209e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/4c5a27fb9bd62d61fa559191a0a31793538d0c6c"
        },
        "date": 1796391970188,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8312202.036652836,
            "unit": "iter/sec",
            "range": "stddev: 1.1392363151516703e-8",
            "extra": "mean: 120.30506424055602 nsec\nrounds: 83592"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 7855718.414976217,
            "unit": "iter/sec",
            "range": "stddev: 4.1609151408803965e-8",
            "extra": "mean: 127.29580506521089 nsec\nrounds: 88881"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5303043.971599026,
            "unit": "iter/sec",
            "range": "stddev: 1.78746819938998e-8",
            "extra": "mean: 188.57094252953559 nsec\nrounds: 55298"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2073685.345160386,
            "unit": "iter/sec",
            "range": "stddev: 7.518461593442132e-8",
            "extra": "mean: 482.2332386800258 nsec\nrounds: 194970"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 464013.5044841762,
            "unit": "iter/sec",
            "range": "stddev: 1.905817167307371e-7",
            "extra": "mean: 2.155109690420879 usec\nrounds: 47645"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f0fa030c3d5909f1522b8e159c3fd391f62536f1",
          "message": "fix: return focus to the input line after a pointer click on a window tab (merges PR #92, addresses #58)\n\nA mouse click on a window tab left the focus on the tab button, so typed\ntext went nowhere. The tab click now calls focusInput() like the menu,\nshade and close buttons. Only a pointer click does so (event.detail > 0);\na keyboard-generated click (detail 0) and arrow-key navigation keep the\nfocus on the tabs. focusInput() still declines while text is selected.\n\nAddresses #58\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T14:06:47Z",
          "tree_id": "ebfc8d91327d1a50a3b560355cc4cf342cd130d3",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/f0fa030c3d5909f1522b8e159c3fd391f62536f1"
        },
        "date": 1796393249028,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12764762.966102483,
            "unit": "iter/sec",
            "range": "stddev: 9.599986090300322e-9",
            "extra": "mean: 78.34066348553075 nsec\nrounds: 133281"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13028689.223490532,
            "unit": "iter/sec",
            "range": "stddev: 8.737616598883189e-9",
            "extra": "mean: 76.75369201354614 nsec\nrounds: 136519"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9634868.588267412,
            "unit": "iter/sec",
            "range": "stddev: 1.0933387869813713e-8",
            "extra": "mean: 103.78968751247129 nsec\nrounds: 99652"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3428596.8355367454,
            "unit": "iter/sec",
            "range": "stddev: 3.998406362250584e-8",
            "extra": "mean: 291.66450532625845 nsec\nrounds: 192530"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 773937.7970086432,
            "unit": "iter/sec",
            "range": "stddev: 1.3768940416487276e-7",
            "extra": "mean: 1.292093503980698 usec\nrounds: 83251"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d51dd4db9c19f2fb181edd676e7e4ed62e71ec2d",
          "message": "fix: show a login link when the web client's login has expired (merges PR #95, addresses #93)\n\nfix: show a login dialog when the web session has expired (addresses #93)\n\nWhen a socket closes before any hello, the connection now checks the\nsession with a same-origin GET of /data/ (401 without a session). On 401\nit stops reconnecting, enters the login-expired status and App opens a\ndialog with a Log in link to /login?next=<client path>. A valid session\nor a failed fetch keeps reconnecting. The session-ended message now\npoints at the login page.\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T17:40:34Z",
          "tree_id": "2a59c2042f2834f8b91fe390d96a3a6e7f8168a0",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d51dd4db9c19f2fb181edd676e7e4ed62e71ec2d"
        },
        "date": 1796406076048,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8132836.074214679,
            "unit": "iter/sec",
            "range": "stddev: 1.7747186384088754e-8",
            "extra": "mean: 122.95833715012654 nsec\nrounds: 79911"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8484252.37689504,
            "unit": "iter/sec",
            "range": "stddev: 1.379990788259652e-8",
            "extra": "mean: 117.86542356086387 nsec\nrounds: 88724"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5387548.600147235,
            "unit": "iter/sec",
            "range": "stddev: 1.8837731671984814e-8",
            "extra": "mean: 185.61317478837614 nsec\nrounds: 55547"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2156747.787289621,
            "unit": "iter/sec",
            "range": "stddev: 8.276098292259604e-8",
            "extra": "mean: 463.66107613199284 nsec\nrounds: 187266"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 460813.90499343927,
            "unit": "iter/sec",
            "range": "stddev: 2.0366011469950337e-7",
            "extra": "mean: 2.1700734052594126 usec\nrounds: 47735"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9d2bd51d86fac5a2fce8a23646bac6fe2d773e16",
          "message": "feat: show a view's menu items in its window menu (merges PR #98, addresses #96)\n\nA view's optional `menu` (endavis/bastproxy#958) adds items to the end of\nits window's \"M\" menu, after the built-in ones. A click runs the item's\ncommand and args through the same call path as a view link, so it has the\nsame status line and view-only refusal. `checked` items render as\ntoggles with the state taken from the view, and a new view replaces the\nitems. Items whose label is already in the menu are dropped with a warning.\n\nVendors core's updated view-v1 schema and the menu example.\n\nAddresses #96\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T19:43:25Z",
          "tree_id": "109dbd159ea148c1a196d2dab61ed9a49ab1f31d",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/9d2bd51d86fac5a2fce8a23646bac6fe2d773e16"
        },
        "date": 1796413443858,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8067234.089236728,
            "unit": "iter/sec",
            "range": "stddev: 1.1141046106733321e-8",
            "extra": "mean: 123.95822272396882 nsec\nrounds: 83251"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8417539.529791122,
            "unit": "iter/sec",
            "range": "stddev: 1.0696413261064984e-8",
            "extra": "mean: 118.79956090028774 nsec\nrounds: 88021"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5226972.161484468,
            "unit": "iter/sec",
            "range": "stddev: 1.5192115168165416e-8",
            "extra": "mean: 191.31534837101535 nsec\nrounds: 54396"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2120326.5036855107,
            "unit": "iter/sec",
            "range": "stddev: 6.850029997460504e-8",
            "extra": "mean: 471.62547761480084 nsec\nrounds: 198453"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 460950.48331343476,
            "unit": "iter/sec",
            "range": "stddev: 1.8409754945666264e-7",
            "extra": "mean: 2.1694304186682563 usec\nrounds: 47484"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ed711b42eacbe42bfa6dd523e9e98b74594bad24",
          "message": "fix: point the status bar's login notice at the login page (merges PR #99, addresses #94)\n\n* fix: point the status bar's login notice at the login page\n\nThe notice told users to run #bp.core.web.login, but login is now a web\npage. It now says \"Not logged in?\" with a Log in link to\n/login?next=<page directory>, from the same loginUrl helper the\nlogin-expired dialog uses. The link takes the dialog's link colour so it\npasses the axe contrast check.\n\nAddresses #94\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* test: keep the login-expired no-link assertion unchanged\n\nAddresses #94\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T20:01:44Z",
          "tree_id": "36710ff88ec27ccd35ef2a76d4a14203f287e6aa",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/ed711b42eacbe42bfa6dd523e9e98b74594bad24"
        },
        "date": 1796414543702,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10836234.009761145,
            "unit": "iter/sec",
            "range": "stddev: 1.205219733978376e-8",
            "extra": "mean: 92.28298310088286 nsec\nrounds: 102313"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10996360.734505892,
            "unit": "iter/sec",
            "range": "stddev: 2.644496756332418e-8",
            "extra": "mean: 90.9391774373191 nsec\nrounds: 112575"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8269943.919188769,
            "unit": "iter/sec",
            "range": "stddev: 1.5697423570460385e-8",
            "extra": "mean: 120.91980426610849 nsec\nrounds: 85933"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2856083.3140307176,
            "unit": "iter/sec",
            "range": "stddev: 8.708694837008358e-8",
            "extra": "mean: 350.12984218192344 nsec\nrounds: 196967"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 613461.025024203,
            "unit": "iter/sec",
            "range": "stddev: 1.577360359454209e-7",
            "extra": "mean: 1.6300954081973613 usec\nrounds: 63156"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "62d58b1d6e7ac3aaef7d74cd529d1a06d4033f76",
          "message": "feat: make links in the output panel clickable (merges PR #100, addresses #97)\n\nVendor the updated socket schema and render output and replay spans\nthat carry a link as focusable buttons. Clicks, Enter and Space run\nthe link through the same call path as view links (shared callLink),\nshow the result in a status line, honor view-only refusals and return\nfocus to the input. A primary mousedown on a link does not start a text\nselection.\n\nAddresses #97\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T20:54:43Z",
          "tree_id": "bbf65022abede3554ad7911fdaa4f3f0d09f5ac8",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/62d58b1d6e7ac3aaef7d74cd529d1a06d4033f76"
        },
        "date": 1796417724030,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9168583.395988189,
            "unit": "iter/sec",
            "range": "stddev: 1.4800921072049944e-8",
            "extra": "mean: 109.06810319657022 nsec\nrounds: 99325"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9413318.908390757,
            "unit": "iter/sec",
            "range": "stddev: 1.1885410496602515e-8",
            "extra": "mean: 106.23245740762371 nsec\nrounds: 98844"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6670275.9292303035,
            "unit": "iter/sec",
            "range": "stddev: 1.4158777149126691e-8",
            "extra": "mean: 149.91883553389852 nsec\nrounds: 68847"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2480516.1081638406,
            "unit": "iter/sec",
            "range": "stddev: 8.920179224898696e-8",
            "extra": "mean: 403.1419093425008 nsec\nrounds: 196696"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 542585.7665504136,
            "unit": "iter/sec",
            "range": "stddev: 4.283317249098921e-7",
            "extra": "mean: 1.8430265990161878 usec\nrounds: 59521"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "587cd667659461d8da86661bef1e7e4bca933f46",
          "message": "chore: add a live-web-checks rule for web-facing changes (merges PR #103, addresses #102)\n\nAdd the live-web-checks rule in .claude/rules, .github/instructions and\n.agents/skills, and point web-facing work to it from a new project\ncontext section in AGENTS.md.\n\nAddresses #102\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T21:12:06Z",
          "tree_id": "9d4891a88547d8024cf114fea85bc6ee83379677",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/587cd667659461d8da86661bef1e7e4bca933f46"
        },
        "date": 1796418767181,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10135018.136475593,
            "unit": "iter/sec",
            "range": "stddev: 8.985752006104137e-9",
            "extra": "mean: 98.66780567476572 nsec\nrounds: 103157"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10412851.129158182,
            "unit": "iter/sec",
            "range": "stddev: 9.658744353576968e-9",
            "extra": "mean: 96.03517687867338 nsec\nrounds: 103800"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8407088.023431726,
            "unit": "iter/sec",
            "range": "stddev: 1.1507091288636531e-8",
            "extra": "mean: 118.94724989352564 nsec\nrounds: 86753"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2982515.1805655262,
            "unit": "iter/sec",
            "range": "stddev: 4.766857233107087e-8",
            "extra": "mean: 335.2874803508581 nsec\nrounds: 194667"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 587659.474495474,
            "unit": "iter/sec",
            "range": "stddev: 1.372115733721441e-7",
            "extra": "mean: 1.7016657492990044 usec\nrounds: 61444"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "180e593afc3930a77af5d347ef7b61e674761a16",
          "message": "feat: run an integration Playwright suite against a real proxy on a throwaway profile (merges PR #104, addresses #101)\n\n* feat: run an integration Playwright suite against a real proxy\n\nAdd `doit web_integration`, which starts core from BASTPROXY_CORE_DIR on a\nthrowaway profile (temporary BASTPROXY_HOME under tmp/, generated passwords,\nfree ports, no MUD), serves the built client through it and runs a separate\nPlaywright project in src/web/e2e-integration/ through the real login page and\nsocket. Scenarios: command output link, view window menu, expired session,\nhello and a view-only session. Teardown always stops the proxy and deletes the\nprofile. A new CI job runs the suite against endavis/bastproxy main. The\nmocked e2e suite is unchanged.\n\nAddresses #101\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* fix: keep the integration suite off the core checkout and inside the bandit guards\n\nRun core from a throwaway environment: UV_PROJECT_ENVIRONMENT points into the\nprofile (deleted at teardown) for both uv commands, which also use --frozen, and\nPYTHONDONTWRITEBYTECODE is set, so the core checkout's .venv, lock file and tree\nare never changed. A test checks the environment of both commands.\n\nStore the fixture plugin as *.py.tmpl, so no tracked Python file sits under\nsrc/web, which [tool.bandit] excludes, and drop the suffix when the task copies\nit into the profile. Remove the nosec comments for B603 and B607, which\n[tool.bandit] already skips, and the one in a test file bandit never reads.\n\nAddresses #101\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-04T21:57:02Z",
          "tree_id": "520610b9108868a153b303e414e48057a761ec97",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/180e593afc3930a77af5d347ef7b61e674761a16"
        },
        "date": 1796421464159,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12522522.569789046,
            "unit": "iter/sec",
            "range": "stddev: 9.445422496762419e-9",
            "extra": "mean: 79.85611480649509 nsec\nrounds: 131996"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12923685.820832739,
            "unit": "iter/sec",
            "range": "stddev: 9.109604586277204e-9",
            "extra": "mean: 77.37730658756952 nsec\nrounds: 136277"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9624139.873140931,
            "unit": "iter/sec",
            "range": "stddev: 1.100302760958287e-8",
            "extra": "mean: 103.90538927959703 nsec\nrounds: 100121"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3454430.8425743678,
            "unit": "iter/sec",
            "range": "stddev: 4.434966004669375e-8",
            "extra": "mean: 289.48328844087195 nsec\nrounds: 194251"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 767761.8814732395,
            "unit": "iter/sec",
            "range": "stddev: 1.4942707343319828e-7",
            "extra": "mean: 1.3024871696952764 usec\nrounds: 83599"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c02a83e35cd603ceb63f13c8c67cd12fa16c89ae",
          "message": "fix: keep submenu arrows on the label's line (merges PR #106, addresses #105)\n\nfix: keep a submenu item's arrow on the same line as its label\n\nThe submenu arrow was floated right, so a long label pushed it onto a second\nline and doubled the row height (44 px against 25 px for \"Set as default\").\nLay submenu buttons out as a flex row with space-between and a gap instead.\nAdd a mocked e2e test that opens Window > Layouts and asserts every row has\nthe same height; it fails with the old CSS.\n\nAddresses #105\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T11:44:11Z",
          "tree_id": "4f56ce32047b118a01b8b9e35d9e17c38f0fde95",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/c02a83e35cd603ceb63f13c8c67cd12fa16c89ae"
        },
        "date": 1796471089823,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9996267.68764814,
            "unit": "iter/sec",
            "range": "stddev: 1.0010939405007904e-8",
            "extra": "mean: 100.0373370588752 nsec\nrounds: 102000"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9894137.600097284,
            "unit": "iter/sec",
            "range": "stddev: 1.5843716329757515e-8",
            "extra": "mean: 101.06995075449198 nsec\nrounds: 103157"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7819044.859655944,
            "unit": "iter/sec",
            "range": "stddev: 1.826751745915072e-8",
            "extra": "mean: 127.89285877610406 nsec\nrounds: 82217"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2944924.882633269,
            "unit": "iter/sec",
            "range": "stddev: 4.142252755343065e-8",
            "extra": "mean: 339.5672351091781 nsec\nrounds: 192419"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 596681.1946110895,
            "unit": "iter/sec",
            "range": "stddev: 1.2605682562722192e-7",
            "extra": "mean: 1.6759368470658595 usec\nrounds: 62602"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "0387aca1f85043137de9f33abdb4c469af2a97c0",
          "message": "feat: show a view's title-bar badge and its display-only menu items (merges PR #112, addresses #109)\n\nDraw a view's `badge` as coloured chips between the window title and its\nbuttons; the chip fill is the span's colour and the text is black or\nwhite, whichever gives at least 4.5:1 contrast. The badge is part of the\nwindow's accessible name and goes away when a snapshot has none.\n\nA menu item without `command` is a disabled row that keeps its label and\nchecked state, stays reachable by keyboard and runs no call. An item with\n`args` but no `command` is skipped with a warning.\n\nRe-vendor the view schema, the menu example and the new badge example\nfrom core 9c6a3980 (bastproxy PR #971). The planted-violation coverage\ntest now plants a larger uncovered file so it stays below the threshold\nas the suite's coverage rises.\n\nAddresses #109\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T13:02:21Z",
          "tree_id": "63ea591bd2b01a546ba75550a05a6f6fb9b366f3",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/0387aca1f85043137de9f33abdb4c469af2a97c0"
        },
        "date": 1796475783185,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8267787.499197203,
            "unit": "iter/sec",
            "range": "stddev: 1.1044388454144188e-8",
            "extra": "mean: 120.951342798433 nsec\nrounds: 86141"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 7710655.504840793,
            "unit": "iter/sec",
            "range": "stddev: 4.375383668385498e-8",
            "extra": "mean: 129.69065981124362 nsec\nrounds: 89662"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5738663.518345215,
            "unit": "iter/sec",
            "range": "stddev: 1.46394892896437e-8",
            "extra": "mean: 174.2566011760796 nsec\nrounds: 58838"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2149250.5212732092,
            "unit": "iter/sec",
            "range": "stddev: 4.962225127998859e-8",
            "extra": "mean: 465.2784727057333 nsec\nrounds: 187829"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 507451.99503310054,
            "unit": "iter/sec",
            "range": "stddev: 1.895578815964005e-7",
            "extra": "mean: 1.970629753726303 usec\nrounds: 55304"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "b90978ec08593b3972837e2c7d27a98bc0f4e3a3",
          "message": "fix: clear a link's result line on the next activity or on dismiss (merges PR #113, addresses #107)\n\nThe result of an output link, view link or window menu item stayed under\nthe panel until the next link click replaced it. It now clears when the\nuser sends a command (a small input-sent signal the input line raises)\nand, in the output panel, when a new output line arrives. Both the\noutput panel and the view renderer also get a dismiss (x) button, which\nis the only way to clear a view window, as it has no live output.\n\nAddresses #107\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T13:34:47Z",
          "tree_id": "55ccf1b639c178f00409e9b7d1ade9052560c279",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/b90978ec08593b3972837e2c7d27a98bc0f4e3a3"
        },
        "date": 1796477730076,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 17090941.5167888,
            "unit": "iter/sec",
            "range": "stddev: 6.171216349856419e-9",
            "extra": "mean: 58.510527288252575 nsec\nrounds: 171557"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 16671867.139095252,
            "unit": "iter/sec",
            "range": "stddev: 6.724473023601914e-9",
            "extra": "mean: 59.9812841391362 nsec\nrounds: 169234"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12714168.285547176,
            "unit": "iter/sec",
            "range": "stddev: 7.25268973457018e-9",
            "extra": "mean: 78.65241182443287 nsec\nrounds: 132066"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4459109.271912071,
            "unit": "iter/sec",
            "range": "stddev: 3.785138450818994e-8",
            "extra": "mean: 224.26003468876618 nsec\nrounds: 46701"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 876866.6627241205,
            "unit": "iter/sec",
            "range": "stddev: 1.833132124092961e-7",
            "extra": "mean: 1.1404242429440148 usec\nrounds: 93058"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "b4180a8e1eb28fcc40d11b7446c8b23ec91fb8cb",
          "message": "feat: show loaded plugin packages and their versions in the About dialog (merges PR #115, addresses #111)\n\nRead the optional hello.packages list (re-vendored socket schema from core\nf3e3e41b) leniently: a bad list or entry is dropped and never rejects hello,\nand a non-https url is dropped. About lists each package after Proxy, with a\nlink for an https url, and tags a proxy or package version that has a .dev or\n+local part with a small \"dev\" tag.\n\nAddresses #111\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T13:54:20Z",
          "tree_id": "7f99919cd386ef42fcd901d94b9103f951269b57",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/b4180a8e1eb28fcc40d11b7446c8b23ec91fb8cb"
        },
        "date": 1796478902909,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12644844.701106088,
            "unit": "iter/sec",
            "range": "stddev: 9.099266840703093e-9",
            "extra": "mean: 79.08361262139712 nsec\nrounds: 131597"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13099904.657708889,
            "unit": "iter/sec",
            "range": "stddev: 8.763618931652515e-9",
            "extra": "mean: 76.33643344201981 nsec\nrounds: 136706"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9599631.624466958,
            "unit": "iter/sec",
            "range": "stddev: 1.2367734238953116e-8",
            "extra": "mean: 104.1706639504021 nsec\nrounds: 99315"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3498549.2320045205,
            "unit": "iter/sec",
            "range": "stddev: 3.955142903522099e-8",
            "extra": "mean: 285.83276486495015 nsec\nrounds: 193686"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 772714.7321764048,
            "unit": "iter/sec",
            "range": "stddev: 1.3322755227112537e-7",
            "extra": "mean: 1.2941386495679077 usec\nrounds: 82878"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5211ae287a1dffd77436a9a4e2e4c753aa1607b3",
          "message": "fix: return the focus to the input line when the tab is reactivated or a key is typed with text selected (merges PR #117, addresses #110)\n\nfocusInput() gave up whenever text was selected, so a typed key or a\nreturning tab left the focus on the output. It now takes an\nignoreSelection option, used by the keydown handler and by new window\nfocus and visibilitychange listeners. The click handler keeps the\nselection check, overlays and view-only sessions still force nothing,\nand Ctrl/Cmd shortcuts still copy the selection.\n\nAddresses #110\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T15:27:21Z",
          "tree_id": "805dd95773fef03918cacb1fcad10dd3bdbcf381",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/5211ae287a1dffd77436a9a4e2e4c753aa1607b3"
        },
        "date": 1796484476085,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12606359.51524774,
            "unit": "iter/sec",
            "range": "stddev: 8.726320279541669e-9",
            "extra": "mean: 79.3250421575295 nsec\nrounds: 132241"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13093392.611927379,
            "unit": "iter/sec",
            "range": "stddev: 8.506921131551313e-9",
            "extra": "mean: 76.37439964101081 nsec\nrounds: 136968"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9644493.78588451,
            "unit": "iter/sec",
            "range": "stddev: 1.1369407087293114e-8",
            "extra": "mean: 103.68610548161483 nsec\nrounds: 99771"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3454542.9242564575,
            "unit": "iter/sec",
            "range": "stddev: 4.184496797495177e-8",
            "extra": "mean: 289.47389623628317 nsec\nrounds: 193125"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 762985.6068561525,
            "unit": "iter/sec",
            "range": "stddev: 1.3265703960524568e-7",
            "extra": "mean: 1.310640713290064 usec\nrounds: 83921"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5778410d583b627ebcb373eedc094463d0196b2d",
          "message": "feat: show a link's command line as a tooltip on output, view and menu links (merges PR #118, addresses #116)\n\nShow each link's hint as its title and aria-description on output links,\nview links and window menu items that run a command, falling back to the\ncommand and args joined with spaces when a proxy sends no hint. The\naccessible name stays the link text, and display-only menu items get no\ntooltip. Re-vendor the socket and view schemas from core a338696d.\n\nAddresses #116\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T20:58:50Z",
          "tree_id": "9dcdde19cf456e08bac9cb66ba166b040a9afd2c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/5778410d583b627ebcb373eedc094463d0196b2d"
        },
        "date": 1796504361947,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9440694.318799827,
            "unit": "iter/sec",
            "range": "stddev: 1.3597354104747657e-8",
            "extra": "mean: 105.92441257298621 nsec\nrounds: 98242"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9752111.95175138,
            "unit": "iter/sec",
            "range": "stddev: 1.2996759778345469e-8",
            "extra": "mean: 102.54189092039802 nsec\nrounds: 102934"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6683826.424259903,
            "unit": "iter/sec",
            "range": "stddev: 1.2295226954240636e-8",
            "extra": "mean: 149.6148966960538 nsec\nrounds: 69794"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2486263.7225714033,
            "unit": "iter/sec",
            "range": "stddev: 1.9788718864431117e-7",
            "extra": "mean: 402.2099469664288 nsec\nrounds: 193275"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 534639.9091828146,
            "unit": "iter/sec",
            "range": "stddev: 4.6397744492315193e-7",
            "extra": "mean: 1.8704177949013907 usec\nrounds: 60995"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ab87ed679bf9ba137468d1e290fb159e0539fb47",
          "message": "chore: bump filelock to 4.3.3 to clear pip-audit findings (merges PR #121, addresses #120)\n\nThe locked filelock 4.2.4 has known vulnerabilities fixed in 4.3.0, so\ndoit audit failed on every branch. filelock is a dev-only transitive\ndependency (pre-commit/virtualenv, pip-audit); uv.lock is the only change.\n\nAddresses #120\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T21:26:28Z",
          "tree_id": "6eb28df549496eae279ce75c54819bde03a443c7",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/ab87ed679bf9ba137468d1e290fb159e0539fb47"
        },
        "date": 1796506026214,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16751947.509118719,
            "unit": "iter/sec",
            "range": "stddev: 1.4130280388578874e-8",
            "extra": "mean: 59.69455189945302 nsec\nrounds: 169549"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 16614388.72658256,
            "unit": "iter/sec",
            "range": "stddev: 1.5631684813189345e-8",
            "extra": "mean: 60.1887927661177 nsec\nrounds: 172742"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12536645.496432986,
            "unit": "iter/sec",
            "range": "stddev: 6.61054522081342e-9",
            "extra": "mean: 79.76615437395331 nsec\nrounds: 129685"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4692474.608714106,
            "unit": "iter/sec",
            "range": "stddev: 3.995046603726134e-8",
            "extra": "mean: 213.1071733756346 nsec\nrounds: 48542"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 836413.4038995412,
            "unit": "iter/sec",
            "range": "stddev: 6.483292457127507e-7",
            "extra": "mean: 1.1955810312672925 usec\nrounds: 91693"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d7d9a40ff002b9baface9e310d014c8c9dfd9735",
          "message": "feat: show the About dialog's components as a table with name, version and link (merges PR #122, addresses #119)\n\n* feat: show the About dialog's components as a table with name, version and link\n\nReplace the definition list and the separate link list with one table:\nComponent, Version and Link columns, one row for the web client, the\nproxy and each plugin package, each link in its component's row. A\npackage without a url leaves its link cell empty.\n\nAddresses #119\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: tag a dev web client version in the About table\n\nThe Web client row shows the same dev tag as the Proxy and package rows\nwhen the client's own version is a dev or local build.\n\nAddresses #119\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T22:01:30Z",
          "tree_id": "2d056e53b43480991df851a578b8ea43f49353a3",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d7d9a40ff002b9baface9e310d014c8c9dfd9735"
        },
        "date": 1796508123410,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 13469060.868839443,
            "unit": "iter/sec",
            "range": "stddev: 8.234270226520381e-9",
            "extra": "mean: 74.24422606282012 nsec\nrounds: 141704"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13692083.566699246,
            "unit": "iter/sec",
            "range": "stddev: 9.342449560047816e-9",
            "extra": "mean: 73.03490335335941 nsec\nrounds: 144030"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10562583.134301215,
            "unit": "iter/sec",
            "range": "stddev: 1.048885427993761e-8",
            "extra": "mean: 94.67381106356203 nsec\nrounds: 108862"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3677941.027530847,
            "unit": "iter/sec",
            "range": "stddev: 4.6612702032423124e-8",
            "extra": "mean: 271.89125451294717 nsec\nrounds: 196387"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 824882.7269576074,
            "unit": "iter/sec",
            "range": "stddev: 1.693803188469597e-7",
            "extra": "mean: 1.2122935386079339 usec\nrounds: 90058"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8b418e82a69687fec5b981de90023b3ba357e8d9",
          "message": "fix: keep a window's menu inside the viewport when the window is near an edge (merges PR #123, addresses #114)\n\nfix: keep a window's menu inside the viewport near an edge\n\nThe top-level menu list was never measured, so an end-aligned window\nmenu near the left edge opened partly off screen. Measure it after it\nopens and flip it horizontally or vertically, pinning it to the left\nedge when it is wider than the viewport. Submenus keep their flipping.\n\nAddresses #114\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T22:19:45Z",
          "tree_id": "e65afd0cc9862b7e33157f3ca6d57436e44dbf15",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/8b418e82a69687fec5b981de90023b3ba357e8d9"
        },
        "date": 1796509218617,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10894978.56629285,
            "unit": "iter/sec",
            "range": "stddev: 8.999361608582159e-9",
            "extra": "mean: 91.78540314836637 nsec\nrounds: 106214"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10636150.593144188,
            "unit": "iter/sec",
            "range": "stddev: 9.383393258456101e-9",
            "extra": "mean: 94.01897718941441 nsec\nrounds: 107713"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8158827.375166928,
            "unit": "iter/sec",
            "range": "stddev: 1.1186132889786592e-8",
            "extra": "mean: 122.56663292616118 nsec\nrounds: 82591"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2968633.904109198,
            "unit": "iter/sec",
            "range": "stddev: 5.3069780786562856e-8",
            "extra": "mean: 336.8552783203732 nsec\nrounds: 189826"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 578237.4182684906,
            "unit": "iter/sec",
            "range": "stddev: 3.798044994105955e-7",
            "extra": "mean: 1.7293934436039455 usec\nrounds: 63480"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "6e76a921fb45507b82f56b1d87b6903e2cfd4d6e",
          "message": "feat: change the main output's font from the menu bar (merges PR #124, addresses #108)\n\nAdd a View menu between Window and Help with a Font group (Type and\nSize) built from the window font menu. The choice applies to the output\npanel and the input line, re-measures the grid size, and is saved in\nlocalStorage under bastproxy-webclient.output-font. Invalid stored\nvalues are ignored per field. Data windows and the interface font are\nunchanged. Saved layouts do not include the output font.\n\nThe menu bar order test in App.test.ts and the keyboard tab-order step\nin e2e/windows.spec.ts now account for the View menu.\n\nAddresses #108\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-05T22:39:15Z",
          "tree_id": "e1bc9f4e10ea9ca7a0c398a0d3ed6f63e5ace21f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/6e76a921fb45507b82f56b1d87b6903e2cfd4d6e"
        },
        "date": 1796510394477,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8186934.03700953,
            "unit": "iter/sec",
            "range": "stddev: 1.6715205682387064e-8",
            "extra": "mean: 122.1458479425191 nsec\nrounds: 84876"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8365713.232059669,
            "unit": "iter/sec",
            "range": "stddev: 1.1988512790127865e-8",
            "extra": "mean: 119.53553418108217 nsec\nrounds: 85823"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5317952.634719942,
            "unit": "iter/sec",
            "range": "stddev: 1.496651003770079e-8",
            "extra": "mean: 188.0422915900346 nsec\nrounds: 54604"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2074622.016720528,
            "unit": "iter/sec",
            "range": "stddev: 7.814610873852472e-8",
            "extra": "mean: 482.0155150868187 nsec\nrounds: 199243"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 463850.6106487244,
            "unit": "iter/sec",
            "range": "stddev: 1.9759602963262966e-7",
            "extra": "mean: 2.155866516164411 usec\nrounds: 48059"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "4c6f383f86f5f67de579c1f509438f4baa711b53",
          "message": "feat: restructure the Window menu and each window's menu into Windows, Layouts, Layer, Auto and Appearance groups (merges PR #126, addresses #125)\n\nThe Window menu now holds a Windows submenu (one submenu per window with\nEnable and Options) and the existing Layouts submenu. A window's menu\nlists the plugin's items, then Layer, Auto and Appearance (Font, Color,\nTransparency). Shade leaves the menu; the title-bar button stays.\nOptions shows the same items as the window's own menu and is disabled\nwhile the window is closed.\n\nColor has nine parts with a picker, current value and Default, plus\nApply to all windows and Reset all colours. Transparency fades the\nwindow background only (10, 25, 50, 75 percent). Both are saved per\nwindow and in layouts.\n\nExisting tests changed only where they find items, plus the approved\nextra changes listed in the PR.\n\nAddresses #125\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-06T22:28:10Z",
          "tree_id": "7bef0d3f1a271591ff310badb4b17d875782cfec",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/4c6f383f86f5f67de579c1f509438f4baa711b53"
        },
        "date": 1796596137348,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8164678.944349273,
            "unit": "iter/sec",
            "range": "stddev: 1.3296368862913057e-8",
            "extra": "mean: 122.47879026426314 nsec\nrounds: 84225"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8361402.846218819,
            "unit": "iter/sec",
            "range": "stddev: 1.2177510067110332e-8",
            "extra": "mean: 119.59715593086374 nsec\nrounds: 87635"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5018589.800678009,
            "unit": "iter/sec",
            "range": "stddev: 2.019838102112321e-8",
            "extra": "mean: 199.25916237762655 nsec\nrounds: 54595"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2122525.804075195,
            "unit": "iter/sec",
            "range": "stddev: 7.791478238819868e-8",
            "extra": "mean: 471.13679281543983 nsec\nrounds: 199641"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 452125.42071167304,
            "unit": "iter/sec",
            "range": "stddev: 1.9886458405259296e-7",
            "extra": "mean: 2.211775658236467 usec\nrounds: 46488"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "427edf08900fd10ee1dca97c4a142513e281b672",
          "message": "feat: add an Appearance dialog for global and per-window font, colours and transparency (merges PR #128, addresses #127)\n\n* feat: add an Appearance dialog for global and per-window font, colours and transparency\n\nView > Appearance... opens a modal on Global; a window's menu > Appearance >\nCustomize... opens it on that window. Scopes are Global, Main output and each\nopen window. Global defaults (font, colours, transparency) apply to every\nwindow that does not override them, persist in browser storage, and travel in\nsaved layouts (loading a layout replaces them). Changes preview live; Cancel,\nEscape and the close button restore the snapshot taken on open. Transparency\ngains an Opaque step so a window can opt out of a global value. \"Apply to all\nwindows\" becomes \"Make these the global defaults\".\n\nAddresses #127\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: label the window reset \"Use global for this window\" and add Clear all window overrides\n\nIn the Appearance dialog a window scope's bottom button now reads \"Use global\nfor this window\" (same behaviour). The Global scope gains \"Clear all window\noverrides\": after an in-app confirmation it clears every stored window's own\nfont, colours and transparency, closed windows included, and resets the Main\noutput font. Cancelling the dialog afterwards restores everything.\n\nAddresses #127\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-07T09:30:44Z",
          "tree_id": "8bf1d79643212dbb9d8111793759e84fdc21989e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/427edf08900fd10ee1dca97c4a142513e281b672"
        },
        "date": 1796635885456,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7498333.277472401,
            "unit": "iter/sec",
            "range": "stddev: 1.2062517118174325e-8",
            "extra": "mean: 133.36297054231338 nsec\nrounds: 81948"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8014188.231754404,
            "unit": "iter/sec",
            "range": "stddev: 1.1396891210268069e-8",
            "extra": "mean: 124.7787013583892 nsec\nrounds: 84804"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5197915.491908821,
            "unit": "iter/sec",
            "range": "stddev: 1.569479006470613e-8",
            "extra": "mean: 192.38481301910736 nsec\nrounds: 54043"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 1867422.1705570451,
            "unit": "iter/sec",
            "range": "stddev: 1.4817973445214193e-7",
            "extra": "mean: 535.4975515267143 nsec\nrounds: 193163"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 455069.5687553517,
            "unit": "iter/sec",
            "range": "stddev: 2.542781163388458e-7",
            "extra": "mean: 2.1974662088152206 usec\nrounds: 47104"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "4f8fedbcc15a7d6271ce0e5547ac596819b04466",
          "message": "fix: keep typing in the input bar after clicking a link in the main output (merges PR #135, addresses #134)\n\n* fix: close an open menu when a link in the main output is clicked so typing returns to the input\n\nAn output link calls preventDefault on mousedown so focus stays put. With a menu open the\nfocus sat on a menu item, so the menu never got its focusout and stayed open. focusInput()\nthen returned early because a [role=\"menu\"] was in the document, and typed keys went to the\nmenu item. The link now blurs a focused menu item or expanded menu button on mousedown, so\nthe menu closes and the input takes the focus.\n\nAddresses #134\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* fix: keep the input's caret when a link in the main output is pressed\n\nonlinkdown cleared the page selection with removeAllRanges() so a press on a link leaves no\nselection. While the command input was focused that also removed its caret: the input stayed\nthe active element and keydown still fired, but no beforeinput or input followed, so nothing\ncould be typed until the input was clicked, though Enter still sent the empty value. The\nhandler now saves the focused text control's selection and restores it after clearing.\n\nAddresses #134\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-07T13:00:26Z",
          "tree_id": "bb4afc019f5c33b1f422d3efb1fec5d052a5c48a",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/4f8fedbcc15a7d6271ce0e5547ac596819b04466"
        },
        "date": 1796648466193,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10127884.439511025,
            "unit": "iter/sec",
            "range": "stddev: 1.015238872013897e-8",
            "extra": "mean: 98.73730352794982 nsec\nrounds: 103157"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10290197.906005105,
            "unit": "iter/sec",
            "range": "stddev: 1.0149210621232934e-8",
            "extra": "mean: 97.17986078930754 nsec\nrounds: 104015"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7959822.8617873015,
            "unit": "iter/sec",
            "range": "stddev: 1.2446500603691954e-8",
            "extra": "mean: 125.63093643712816 nsec\nrounds: 81447"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2956429.6723172213,
            "unit": "iter/sec",
            "range": "stddev: 4.2848658005940387e-8",
            "extra": "mean: 338.2458271757939 nsec\nrounds: 193125"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 596503.5649945466,
            "unit": "iter/sec",
            "range": "stddev: 1.2265313608794184e-7",
            "extra": "mean: 1.6764359153648014 usec\nrounds: 62213"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "25ed74b7fc16f6104b11229155c8baa19d1a9573",
          "message": "chore: synchronize with pyproject-template cff4fcb (merges PR #137, addresses #136)\n\nSyncs the following template improvements:\n- endavis/pyproject-template#1372 (rename every doit task to <target>_<action>, ADR-9033)\n- endavis/pyproject-template#1374 (doc task-name fixes, tests/test_doc_doit_commands.py)\n- endavis/pyproject-template#1371 (doit repo_actions_policy)\n- endavis/pyproject-template#1368 (document the Actions event policy)\n- endavis/pyproject-template#1364 (distinct dependabot catch-all group names)\n- endavis/pyproject-template#1360 (type-check shipped tests where tests/ is a package)\n- endavis/pyproject-template#1359 (StructuredFileFormatter tests)\n- endavis/pyproject-template#1353 (one issue listing surviving mutants)\n- endavis/pyproject-template#1355, endavis/pyproject-template#1366,\n  endavis/pyproject-template#1365 (dependency and setup-uv bumps)\n\nProject-specific follow-through:\n- Add \"web\" to NAMING_TARGETS so the web_* tasks keep their names;\n  recorded in ADR-0001.\n- Rename task references in the web tasks, their tests, web-client.md\n  and ADR-0001; keep the web_* task_deps in the renamed tasks.\n- Name the npm dependabot catch-all group npm-minor-and-patch.\n- Pin the integration job's setup-uv to v10.4.2 like the other jobs.\n- Restore the __PACKAGE_NAME__ placeholder in ai-sync-checklist.md.\n- Record template sync point cff4fcba9394015b8f92593537a60a5c918b05b1.\n\nAddresses #136\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1seot4uYTuBp3wPtsqM\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-07T15:27:14Z",
          "tree_id": "8d85ebce5b871e98c4137687499ef6882ed42a9b",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/25ed74b7fc16f6104b11229155c8baa19d1a9573"
        },
        "date": 1796657272334,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8241958.928937212,
            "unit": "iter/sec",
            "range": "stddev: 1.2865437681976218e-8",
            "extra": "mean: 121.33037893322147 nsec\nrounds: 87245"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8292954.819705231,
            "unit": "iter/sec",
            "range": "stddev: 1.2084635559788914e-8",
            "extra": "mean: 120.58428168737383 nsec\nrounds: 85165"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5460164.268949426,
            "unit": "iter/sec",
            "range": "stddev: 1.3800301990663348e-8",
            "extra": "mean: 183.14467308002935 nsec\nrounds: 55916"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2039948.6819526202,
            "unit": "iter/sec",
            "range": "stddev: 7.03970322291914e-8",
            "extra": "mean: 490.20841006784997 nsec\nrounds: 197668"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 445240.85465776955,
            "unit": "iter/sec",
            "range": "stddev: 2.0887714048317062e-7",
            "extra": "mean: 2.2459753850949755 usec\nrounds: 47195"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d76dc85bdec1058a4868954a1c2745b85bdbeb2e",
          "message": "feat: a Plugin menu that shows and changes plugin settings, commands and help (merges PR #140, addresses #51)\n\n* feat: a Plugin menu that shows and changes plugin settings, commands and help\n\nAdd a Plugins menu, shown when the proxy offers the web.plugins.state topic. It lists\nthe loaded plugins grouped by package and opens a window for one, with Settings,\nCommands and Help tabs.\n\nSettings shows each value, default and help with a control that fits its type (toggle,\nnumber, text), a Restore default button, and the proxy's own message when a value is\nrefused. A secret setting is shown as not viewable. Commands lists every command with\nits help and runs one that needs no arguments through the existing command path. The\nwindow follows the topic, says so when its plugin is unloaded, and fetches the plugin\nagain when it returns. A view-only session sees disabled controls.\n\nThe integration spec skips until the proxy has plugins.web.plugins (bastproxy#919).\n\nAddresses #51\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: show a plugin's version only when it has one, dim disabled setting inputs, load the plugins plugin in the integration proxy\n\nA plugin's version arrives from core as a number, which the client read as empty and\nshowed as \"(version )\". Read a number as its text and leave the \"(version ...)\" part out\nwhen there is none.\n\nA disabled input, number field or checkbox in the Settings tab now looks inactive (half\nopacity, dashed border), so a view-only session no longer looks editable.\n\nweb_integration starts the proxy with plugins.web.plugins in pluginstoload so the\nPlugin spec runs. Against core main, which lacks that plugin, the proxy still starts\nand the spec skips.\n\nAddresses #51\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: Run in the plugin window sends the command as typed input\n\nThe Run button on the Commands tab no longer makes a call and shows the result in the\nwindow. It sends the command's full text through the same path as the input bar, so the\noutput shows in the main output, and it tells the other result panels that a command was\nsent, as a typed line does. The status area, its dismiss button and the clearing on the\nnext command are gone. Run stays disabled in a view-only session. A Run is not added to\nthe input history: that list belongs to the input line.\n\nAddresses #51\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-08T18:23:12Z",
          "tree_id": "bc7e1e0699959fc2b54caa3c948b9da3c52f55bc",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d76dc85bdec1058a4868954a1c2745b85bdbeb2e"
        },
        "date": 1796754236679,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12451767.35324823,
            "unit": "iter/sec",
            "range": "stddev: 1.4264543762732091e-8",
            "extra": "mean: 80.30988466381321 nsec\nrounds: 131182"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13197785.40780564,
            "unit": "iter/sec",
            "range": "stddev: 1.4501233885824775e-8",
            "extra": "mean: 75.77028790061736 nsec\nrounds: 136818"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10037683.769946938,
            "unit": "iter/sec",
            "range": "stddev: 1.0743153890887345e-8",
            "extra": "mean: 99.6245770357922 nsec\nrounds: 104406"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3480194.852101093,
            "unit": "iter/sec",
            "range": "stddev: 6.190552640382979e-8",
            "extra": "mean: 287.3402330896132 nsec\nrounds: 194553"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 769017.120571516,
            "unit": "iter/sec",
            "range": "stddev: 2.042825113962533e-7",
            "extra": "mean: 1.3003611665457104 usec\nrounds: 82380"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "cfabcbc9ac9145e1107e1a20486a8f2f3bb58266",
          "message": "feat: make the Plugin window compact and easier to use (merges PR #142, addresses #141)\n\n* feat: make the Plugin window compact and easier to use\n\nSettings are one compact row each, with a modified marker and the default,\nRestore on modified rows, Restore all defaults (confirmed), a filter, values\napplied on Enter or blur with a check flash, and a colour picker and number\nspinner for colour and int settings. Commands are grouped and get a form\nbuilt from the argument data; Run sends through the input path and Insert\nfills the input bar. The header has Reload and Unload (Unload confirmed),\nHelp is laid out with headings and code, and each part of the window has its\nown theme-based colour. View-only sessions keep state-changing controls\ndisabled and Insert enabled.\n\nThe settings dropdown is not built: core sends no choices for settings.\nPlugin windows open at 480x400 so the rows fit.\n\nAddresses #141\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: divide plugin window rows into blocks and add collapsible command help\n\nEach setting and command entry is now a distinct block: a zebra stripe from\nthe window colours, more padding, a gap and a clearer rule between rows. The\ncontrast test covers every role colour on both the window background and\nthe stripe.\n\nEach command gets a Help section, collapsed by default, with the\ndescription and each argument's name, flags, help, required, default and\nchoices. The -h/--help switch that core sends by mistake\n(endavis/bastproxy#1018) is filtered out on the client.\n\nAddresses #141\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: fade out the proxy's confirmation message with the check mark\n\nAfter a successful change the proxy's message now fades out together with\nthe check mark, on the same timer, and is then removed. A refusal message\nstays until the next edit. With reduced motion set, the message is removed\nat the end of the flash without the animation.\n\nAddresses #141\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-08T20:02:17Z",
          "tree_id": "e646791da8b9da7b54dd9b1cb1d31b00c4295c2d",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/cfabcbc9ac9145e1107e1a20486a8f2f3bb58266"
        },
        "date": 1796760176991,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10120638.406881103,
            "unit": "iter/sec",
            "range": "stddev: 1.0453887299501587e-8",
            "extra": "mean: 98.80799607662024 nsec\nrounds: 103477"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10492000.928866014,
            "unit": "iter/sec",
            "range": "stddev: 1.0858183771888784e-8",
            "extra": "mean: 95.31070448619195 nsec\nrounds: 104232"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8162556.746719459,
            "unit": "iter/sec",
            "range": "stddev: 1.1091753152560176e-8",
            "extra": "mean: 122.51063374253431 nsec\nrounds: 82857"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3008359.321320864,
            "unit": "iter/sec",
            "range": "stddev: 5.0518671611496016e-8",
            "extra": "mean: 332.40710074517807 nsec\nrounds: 193874"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 583416.7105988621,
            "unit": "iter/sec",
            "range": "stddev: 2.5814710001514403e-7",
            "extra": "mean: 1.7140407222369856 usec\nrounds: 62251"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e01f49bf60e990f70722ac2926d39bde333eb788",
          "message": "feat: show the extra view tabs that plugins add to the Plugin window (merges PR #145, addresses #143)\n\nThe Plugin window renders the optional tabs field of web.plugins.get after\nthe built-in Settings, Commands and Help tabs, through the shared view\nnodes, with no code specific to a tab. Links in them run as calls and show\ntheir result under the tab. The window re-fetches only the tabs on each\ntopic update when the proxy sends them, so they update on change and go\naway on unload. A proxy that sends no tabs shows the window as before.\n\nAddresses #143\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-08T21:45:08Z",
          "tree_id": "948af7e6814632cb1fe4f0812375472e6e9bb6e5",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/e01f49bf60e990f70722ac2926d39bde333eb788"
        },
        "date": 1796766351499,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16365940.485999338,
            "unit": "iter/sec",
            "range": "stddev: 7.443174816628144e-9",
            "extra": "mean: 61.10250742115771 nsec\nrounds: 166418"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 16546050.581128225,
            "unit": "iter/sec",
            "range": "stddev: 5.516860093759849e-9",
            "extra": "mean: 60.43738323516071 nsec\nrounds: 163962"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12769030.56707772,
            "unit": "iter/sec",
            "range": "stddev: 7.98473103764247e-9",
            "extra": "mean: 78.31448086421621 nsec\nrounds: 130515"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4469351.351035329,
            "unit": "iter/sec",
            "range": "stddev: 3.569416137676179e-8",
            "extra": "mean: 223.74611469477543 nsec\nrounds: 46506"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 891721.356779082,
            "unit": "iter/sec",
            "range": "stddev: 1.096229280517365e-7",
            "extra": "mean: 1.1214265447359284 usec\nrounds: 93058"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5f05947614336de657cf170c2aae1f03e660f8eb",
          "message": "feat: render collapsible details and copy spans in views (merges PR #146, addresses #144)\n\nTeach the view renderer the two nodes core added in bastproxy#1020. A\ndetails node renders as a native details/summary, collapsed unless\nopen, toggled by mouse, Enter and Space, with its body rendered\nrecursively. A span with copy renders as a button that writes its text to\nthe clipboard and shows \"Copied\"; it works in view-only sessions and, if\nthe Clipboard API fails, shows the text selected in a read-only box.\n\nRe-vendor the view schema and add the details and copy examples.\n\nAddresses #144\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-08T22:19:03Z",
          "tree_id": "0c59d9c603e57f3879410874418c136b15b5daae",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/5f05947614336de657cf170c2aae1f03e660f8eb"
        },
        "date": 1796768380075,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12013945.160202254,
            "unit": "iter/sec",
            "range": "stddev: 1.6095935285013954e-8",
            "extra": "mean: 83.23660435146893 nsec\nrounds: 124689"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12711232.04165698,
            "unit": "iter/sec",
            "range": "stddev: 9.565693198818643e-9",
            "extra": "mean: 78.67058021778072 nsec\nrounds: 130158"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9188050.24710875,
            "unit": "iter/sec",
            "range": "stddev: 1.7984856866360425e-8",
            "extra": "mean: 108.83701907427805 nsec\nrounds: 94994"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3348715.432093487,
            "unit": "iter/sec",
            "range": "stddev: 4.438254427318841e-8",
            "extra": "mean: 298.6219702086895 nsec\nrounds: 198492"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 754736.6116666234,
            "unit": "iter/sec",
            "range": "stddev: 1.8432063112118144e-7",
            "extra": "mean: 1.3249655370391817 usec\nrounds: 82210"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9b420cc7767d711a3ba1d8a248a25aa8643ed678",
          "message": "feat: close the link result box on Escape (merges PR #148, addresses #147)\n\nEscape pressed in the input line now clears the \"Link result\" box when\none is shown. The input keeps its text and focus. A press that a menu,\ndialog, copy box or data window already handled (defaultPrevented, or an\noverlay open) is left to it, and Escape with no result shown is\nuntouched. Adds unit tests, an integration spec and a docs paragraph.\n\nAddresses #147\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-10T15:13:47Z",
          "tree_id": "9b33a6f44ceecf6706acc2a03061d6663175ce3b",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/9b420cc7767d711a3ba1d8a248a25aa8643ed678"
        },
        "date": 1796915670119,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10233672.575032912,
            "unit": "iter/sec",
            "range": "stddev: 9.583246343937005e-9",
            "extra": "mean: 97.71663033657141 nsec\nrounds: 102945"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10508725.746490613,
            "unit": "iter/sec",
            "range": "stddev: 9.69976743808925e-9",
            "extra": "mean: 95.15901586202779 nsec\nrounds: 105219"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8210661.54136025,
            "unit": "iter/sec",
            "range": "stddev: 2.876720203552016e-8",
            "extra": "mean: 121.79286589303636 nsec\nrounds: 86528"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2868503.944954702,
            "unit": "iter/sec",
            "range": "stddev: 9.135969809410624e-8",
            "extra": "mean: 348.61377888598 nsec\nrounds: 190840"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 587010.4779036904,
            "unit": "iter/sec",
            "range": "stddev: 1.7932022270213672e-7",
            "extra": "mean: 1.7035471045954105 usec\nrounds: 61943"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a1794fc828476f4e06f82f559183de869aade122",
          "message": "feat: render a view's header as a fixed-height band when it sets header_rows (merges PR #150, addresses #149)\n\n* feat: render a view's header as a fixed-height band when it sets header_rows\n\nParse a view's header_rows field (a root-only integer of 1 or more that\nneeds a header; invalid values are dropped) and render the header in a\nbox exactly that many text rows tall. Text wraps inside the box and is\ncut with an ellipsis beyond the last row; the box shows even when the\nheader is empty. The band background is mixed from the window's own text\nand background colours, so it differs from the body in light and dark\nthemes. The row count is set through the CSSOM, so the CSP is unchanged,\nand the window's autosize counts the fixed box. Views without\nheader_rows render as before.\n\nAddresses #149\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: vendor core's header_rows schema fields\n\nRe-vendor view-v1.schema.json from core commit 975bd4dd, which adds\nheader_rows (an integer of 1 or more) and a root dependentRequired\nthat makes it need a header. Update the source file's commit and\nsha256, and add a schema test for the field.\n\nAddresses #149\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* chore: pin the vendored view schema to the merged core commit\n\nCore PR #1039 merged as adb681b6; the vendored view-v1 schema is\nbyte-identical, so only the recorded commit changes.\n\nAddresses #149\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-10T16:13:38Z",
          "tree_id": "dd5943af3436406ab42f99ea7f9ecb11f99e6f8c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/a1794fc828476f4e06f82f559183de869aade122"
        },
        "date": 1796919260510,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8166846.206489925,
            "unit": "iter/sec",
            "range": "stddev: 1.2045624176535804e-8",
            "extra": "mean: 122.44628767532475 nsec\nrounds: 84804"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8450750.143947048,
            "unit": "iter/sec",
            "range": "stddev: 1.0883844132895828e-8",
            "extra": "mean: 118.33269034894636 nsec\nrounds: 87405"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5449330.601636198,
            "unit": "iter/sec",
            "range": "stddev: 1.4037133993441225e-8",
            "extra": "mean: 183.50877806895093 nsec\nrounds: 56108"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2070969.5484254975,
            "unit": "iter/sec",
            "range": "stddev: 6.581274874011975e-8",
            "extra": "mean: 482.86562241355654 nsec\nrounds: 196851"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 456884.4080547944,
            "unit": "iter/sec",
            "range": "stddev: 1.8795565583875935e-7",
            "extra": "mean: 2.188737418852931 usec\nrounds: 47150"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ac4ff963c7b572c6ac103c9e58d1e48571c223ef",
          "message": "feat: key view tabs by id, follow a view's selected tab and colour tab labels (merges PR #152, addresses #151)\n\nRender the tab fields core added in endavis/bastproxy#1043.\n\n- Tabs are keyed by their id: the window tab bar, the in-content strip and\n  the saved choice use the id, so a label that changes with status keeps\n  its selection. A saved choice that is an old label still resolves by\n  label, so no stored data is rewritten.\n- A tabs node's selected is applied only when it changes, so the user's\n  clicks stand in between. A selected naming a missing tab is ignored.\n- A tab label given as spans is drawn with its colours; the joined text is\n  used as plain text.\n- Re-vendor view-v1.schema.json and the tabs-selected example from core\n  cabed9c7.\n- Add unit tests and an e2e-integration spec run against a live proxy.\n\nThe one existing assertion that changed is in ViewRenderer.test.ts: ontab\nnow receives the tab id, not its label.\n\nAddresses #151\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-10T21:03:09Z",
          "tree_id": "6a32539ac8aef22e835928e25c76d9ccaf9cacd4",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/ac4ff963c7b572c6ac103c9e58d1e48571c223ef"
        },
        "date": 1796936624590,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10175303.479460973,
            "unit": "iter/sec",
            "range": "stddev: 9.32218170385702e-9",
            "extra": "mean: 98.27716706617325 nsec\nrounds: 101792"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10346389.112007253,
            "unit": "iter/sec",
            "range": "stddev: 9.473239827579347e-9",
            "extra": "mean: 96.65207727780837 nsec\nrounds: 104998"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8320660.70971604,
            "unit": "iter/sec",
            "range": "stddev: 1.4192242845638122e-8",
            "extra": "mean: 120.18276371157634 nsec\nrounds: 84126"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2903790.07473944,
            "unit": "iter/sec",
            "range": "stddev: 4.667436954280254e-8",
            "extra": "mean: 344.37751154918834 nsec\nrounds: 192013"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 626198.9105296677,
            "unit": "iter/sec",
            "range": "stddev: 1.3008271177933932e-7",
            "extra": "mean: 1.596936665306802 usec\nrounds: 65907"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d3f0334a34de6a2038b1c23add9dbdd75a6a7737",
          "message": "feat: update the Window menu when the proxy's topic list changes (merges PR #154, addresses #153)\n\nHandle the topics message core added in endavis/bastproxy#1047.\n\n- A topics message replaces the topic list, display hints and packages, so\n  the Window menu follows plugins that load or unload without a reconnect.\n  A watched topic that is newly listed is subscribed again.\n- When a topic leaves the list, its open window closes but its saved\n  layout stays, so it reopens in place when the topic returns.\n- topic_removed also drops the topic from the topic list, so a proxy\n  without the new message still clears the menu.\n- Re-vendor socket-v1.schema.json from core 783fbd69.\n- Add unit tests and an e2e-integration spec that unloads and loads\n  plugins.test.cookbook against a live proxy.\n\nNo existing test assertion changed.\n\nAddresses #153\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-11T15:31:06Z",
          "tree_id": "f92c14a22e6cfdbdb6d497e584a033433ff59757",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d3f0334a34de6a2038b1c23add9dbdd75a6a7737"
        },
        "date": 1797003109839,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8150398.572113426,
            "unit": "iter/sec",
            "range": "stddev: 1.2652287648386422e-8",
            "extra": "mean: 122.69338623775998 nsec\nrounds: 84303"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8124111.226789233,
            "unit": "iter/sec",
            "range": "stddev: 1.1405666968380723e-8",
            "extra": "mean: 123.0903876232643 nsec\nrounds: 85676"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5331415.955814508,
            "unit": "iter/sec",
            "range": "stddev: 1.615767918093201e-8",
            "extra": "mean: 187.56743204577532 nsec\nrounds: 55920"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2070147.7861338858,
            "unit": "iter/sec",
            "range": "stddev: 1.2252473164313822e-7",
            "extra": "mean: 483.05729991748785 nsec\nrounds: 185598"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 471031.00263569923,
            "unit": "iter/sec",
            "range": "stddev: 1.8457453669967532e-7",
            "extra": "mean: 2.1230025081245265 usec\nrounds: 49240"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "2114731db75792d0cb5a6db204bfc543be0a5399",
          "message": "feat: pop any window out into its own browser tab or window (merges PR #159, addresses #158)\n\n* feat: pop any window out into its own browser tab or window\n\nEvery window's menu gets Pop out (Layer group). The window opens alone\nin a new tab at ?window=<topic> (or ?plugin=<id>), on the same login\nsession and its own socket, and fills the page. The main page hides it\nand marks it \"(popped out)\" in the Window (or Plugins) menu; that entry\nbrings it back.\n\nThe two pages talk over a BroadcastChannel. The main page pings and the\npopped page answers, so a crashed or closed tab is detected by timeout\n(a background tab's timers are throttled, so a heartbeat from it would\nlook like a crash). The main page owns every localStorage write; the\npopped page sends validated patches. The saved layout records poppedOut,\nand a reload keeps the window hidden only while its page answers. No\nproxy change is needed.\n\nAddresses #158\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* test: wait for the socket to open before the integration specs type a command\n\nThe integration login helper returned as soon as the command input was\nvisible, which is before the socket opens. A command typed in that gap\nis refused with \"Not sent: the connection is not open\", so the logout\nin session.spec.ts never ran and its login dialog never showed. The\nspecs that ran before it left that race rarely lost; with popout.spec.ts\nahead of it, it lost in CI twice and in about half the local runs.\n\nlogin() now also waits for the \"Connected\" status. No spec assertion\nchanges.\n\nAddresses #158\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-11T18:03:59Z",
          "tree_id": "ba3f519fd83175ae0a65d9ac5013468576ace001",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/2114731db75792d0cb5a6db204bfc543be0a5399"
        },
        "date": 1797012274909,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9935658.623395788,
            "unit": "iter/sec",
            "range": "stddev: 9.939789252318577e-9",
            "extra": "mean: 100.64758038740086 nsec\nrounds: 102628"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10244609.031358765,
            "unit": "iter/sec",
            "range": "stddev: 1.5614675592750437e-8",
            "extra": "mean: 97.61231462703928 nsec\nrounds: 103157"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8252390.91209369,
            "unit": "iter/sec",
            "range": "stddev: 1.2063521778274832e-8",
            "extra": "mean: 121.17700320455286 nsec\nrounds: 85201"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3009455.3519447264,
            "unit": "iter/sec",
            "range": "stddev: 4.402713867253456e-8",
            "extra": "mean: 332.2860395166835 nsec\nrounds: 193874"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 628571.6205342724,
            "unit": "iter/sec",
            "range": "stddev: 1.343688642703279e-7",
            "extra": "mean: 1.590908605052868 usec\nrounds: 61185"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f9bc7b94202b431533b9a26bbd3141a8eb551873",
          "message": "feat: add a live Map window that draws the rooms around the character (merges PR #160, addresses #156)\n\nThe client.mapper.local topic now draws as an SVG map in its data window,\ntitled \"Local Map\" unless the proxy sends a title. Rooms are boxes filled\nfrom the topic's colors map, exits are lines, unexplored exits are dashed\nstubs, up and down exits get arrows and the current room is highlighted.\nThe view is centred on the current room and follows the window size. Rooms\non other levels are left out. A room's name and uid show on hover. Click\nto go and room actions are left to #157.\n\nAddresses #156\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-11T19:43:55Z",
          "tree_id": "933e4db2dee35af2802b12244b9d1d6dfc35276d",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/f9bc7b94202b431533b9a26bbd3141a8eb551873"
        },
        "date": 1797018277204,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15608174.56938109,
            "unit": "iter/sec",
            "range": "stddev: 4.167575962818584e-8",
            "extra": "mean: 64.06899125550035 nsec\nrounds: 158504"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 16245743.840649538,
            "unit": "iter/sec",
            "range": "stddev: 7.219481197351406e-9",
            "extra": "mean: 61.55458376106083 nsec\nrounds: 166695"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12663492.088221595,
            "unit": "iter/sec",
            "range": "stddev: 8.330836054628933e-9",
            "extra": "mean: 78.96715953493643 nsec\nrounds: 124969"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4800917.27932446,
            "unit": "iter/sec",
            "range": "stddev: 1.4812475208894948e-8",
            "extra": "mean: 208.29352846935754 nsec\nrounds: 48684"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 900576.311459178,
            "unit": "iter/sec",
            "range": "stddev: 2.740861250045507e-7",
            "extra": "mean: 1.1104000707943658 usec\nrounds: 93232"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1d579e7a7dad8df022dc64ca6f95b9b34dc86a0e",
          "message": "feat: show a view span's hover text (merges PR #163, addresses #162)\n\nVendor the view schema and the tooltip example from core 60024b2e\n(endavis/bastproxy#1060). A span's tooltip is parsed like copy text\n(1 to 1024 code points, newlines allowed, no other control character)\nand shown as the native title: on a plain, countdown, table cell or\nsummary span directly, and on a link or copy button with the command\nline or \"Copy to clipboard\" under it, on title and aria-description.\nSpans without the field are unchanged.\n\nAddresses #162\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-11T21:31:21Z",
          "tree_id": "eb60a4db4d69b21b26fe1c28ae91327370364952",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/1d579e7a7dad8df022dc64ca6f95b9b34dc86a0e"
        },
        "date": 1797024727709,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9273825.737636957,
            "unit": "iter/sec",
            "range": "stddev: 1.2749162144213832e-8",
            "extra": "mean: 107.83036346494988 nsec\nrounds: 96488"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9440328.157632409,
            "unit": "iter/sec",
            "range": "stddev: 1.1824823355806989e-8",
            "extra": "mean: 105.9285210537422 nsec\nrounds: 100362"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6667768.122902145,
            "unit": "iter/sec",
            "range": "stddev: 1.5788321522703706e-8",
            "extra": "mean: 149.97522132859507 nsec\nrounds: 70009"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2366911.853363715,
            "unit": "iter/sec",
            "range": "stddev: 1.3574253977367264e-7",
            "extra": "mean: 422.49144114887895 nsec\nrounds: 198099"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 544823.3942770063,
            "unit": "iter/sec",
            "range": "stddev: 6.038041029252826e-7",
            "extra": "mean: 1.8354571600711531 usec\nrounds: 59748"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "60dd8e06fcf34fe3933de98576f8dc074371dcf8",
          "message": "fix: keep an auto-sized window free of an empty scrollbar (merges PR #166, addresses #165)\n\n* fix: keep an auto-sized window from showing a scrollbar it does not need\n\nAn auto-sized window could keep a vertical scrollbar with nothing real to\nscroll, for two measured reasons.\n\nAt a fractional devicePixelRatio the layout snaps the window to device\npixels, so the body came out narrower than its max-content width (566.67\nagainst 566.78 px at a ratio of 1.5). Every pre-wrap row then wrapped, the\ncontent grew far past the fitted height, and the scrollbar that appeared\nnarrowed the body further. measureWidth and measureTitleWidth now add one\npixel of slack when the ratio is not an integer.\n\nOpening or closing a details section changes only its open attribute, which\nthe fit observer did not watch, so the window never re-fitted and a\nscrollbar stayed after the rows were collapsed. The observer now also\nwatches open.\n\nAddresses #165\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* fix: measure an auto-sized window's height with fractional chrome\n\nmeasureHeight took the window's chrome (title bar, borders) from the\nrounded offsetHeight of the section and the body. When the chrome has a\nfractional height, which depends on the root font size, the body could end\na fraction of a pixel shorter than its content. scrollHeight rounds to an\ninteger, so it hid the overflow, but the browser still showed a vertical\nscrollbar, which narrowed the body and wrapped its rows.\n\nmeasureHeight now also reads the fractional chrome from the bounding rects\nand returns the larger of the old result and the ceiling of the exact\ntotal. Measured at a device pixel ratio of 2 with a root font size of\n15.25px: the section was 378px, the body 324.5625px and its content\n324.75px, so 379px was needed.\n\nAddresses #165\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-11T23:18:04Z",
          "tree_id": "fd99d3321d2d18942c4806186bb3bd4abcdc56e9",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/60dd8e06fcf34fe3933de98576f8dc074371dcf8"
        },
        "date": 1797031116250,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15751470.320749434,
            "unit": "iter/sec",
            "range": "stddev: 3.6885894807872175e-8",
            "extra": "mean: 63.48613682639509 nsec\nrounds: 161577"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15709959.614866102,
            "unit": "iter/sec",
            "range": "stddev: 8.396761437004025e-9",
            "extra": "mean: 63.65388737560565 nsec\nrounds: 162629"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11431477.794101486,
            "unit": "iter/sec",
            "range": "stddev: 8.057341918307491e-9",
            "extra": "mean: 87.47775379627546 nsec\nrounds: 115969"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4277199.630202884,
            "unit": "iter/sec",
            "range": "stddev: 2.247500254088035e-8",
            "extra": "mean: 233.79783186611894 nsec\nrounds: 44536"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 824834.9238238189,
            "unit": "iter/sec",
            "range": "stddev: 8.375029820634128e-8",
            "extra": "mean: 1.2123637968239032 usec\nrounds: 83907"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c523c05976efebf0cc28667ef64352070527f804",
          "message": "fix: line up expandable view rows with plain lines (merges PR #167, addresses #161)\n\nfix: align expandable view rows with plain lines\n\nA details row's summary started about 17 px right of the plain lines\nbeside it, because the disclosure marker took inline space. Padded\nmonospace tables that mix both lost their column alignment.\n\nThe marker now hangs in a --view-marker wide margin to the left of the\ntext, drawn as summary::before with empty alt text so the accessible\nname is unchanged. A view that contains a details node reserves that\nmargin as padding inside the window body, so the marker is not clipped\nand the auto-size width measurement counts it. A nested details body is\nindented by the same width, so nested summaries line up with the plain\nlines in their body. Views without details are unchanged.\n\nAddresses #161\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-12T12:53:06Z",
          "tree_id": "790b2345c8d42bf9d984595d0b9e81982e7fc75e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/c523c05976efebf0cc28667ef64352070527f804"
        },
        "date": 1797080024491,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7812543.550504742,
            "unit": "iter/sec",
            "range": "stddev: 1.3896598168327376e-8",
            "extra": "mean: 127.99928647250783 nsec\nrounds: 82015"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8308094.700831474,
            "unit": "iter/sec",
            "range": "stddev: 1.9867622778702702e-8",
            "extra": "mean: 120.36454036807261 nsec\nrounds: 86874"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5340874.457461103,
            "unit": "iter/sec",
            "range": "stddev: 2.5769590899022017e-8",
            "extra": "mean: 187.23525669153645 nsec\nrounds: 55826"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2045174.875499351,
            "unit": "iter/sec",
            "range": "stddev: 7.315389381225587e-8",
            "extra": "mean: 488.9557426016391 nsec\nrounds: 194591"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 456030.98856739164,
            "unit": "iter/sec",
            "range": "stddev: 2.2318749496292568e-7",
            "extra": "mean: 2.1928334369150475 usec\nrounds: 46993"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e51502b2ffdff4960655b84a27dabb47bae6912d",
          "message": "feat: show replies to view links in the main output (merges PR #168, addresses #164)\n\nA click on a view-window link or a window-menu item now shows the\nreply in the main output's Link result, where replies to main-output\nlinks already show, instead of a status line inside the window.\nView windows lose the status line and its dismiss button. A popped-out\nwindow relays its reply to the main page over the popout channel.\n\nAddresses #164\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-12T16:42:47Z",
          "tree_id": "586d83b1421dd920a0529977175c8543f548507e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/e51502b2ffdff4960655b84a27dabb47bae6912d"
        },
        "date": 1797093802109,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10288746.729485998,
            "unit": "iter/sec",
            "range": "stddev: 1.556379536847769e-8",
            "extra": "mean: 97.19356752500775 nsec\nrounds: 113084"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10833104.242507553,
            "unit": "iter/sec",
            "range": "stddev: 9.842392916251744e-9",
            "extra": "mean: 92.30964436547586 nsec\nrounds: 114837"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8024899.508445668,
            "unit": "iter/sec",
            "range": "stddev: 1.5188340306903654e-8",
            "extra": "mean: 124.61215233257028 nsec\nrounds: 85786"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2994753.7546952707,
            "unit": "iter/sec",
            "range": "stddev: 4.6931415380698344e-8",
            "extra": "mean: 333.91727063775045 nsec\nrounds: 194213"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 614775.6958897,
            "unit": "iter/sec",
            "range": "stddev: 2.999020530576057e-7",
            "extra": "mean: 1.6266095206525784 usec\nrounds: 70867"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "be5c7a73f72a37c1216247903483b3e35a42c8da",
          "message": "fix: auto-size fits a window's tab bar (merges PR #174, addresses #173)\n\nfix: fit a window's tab bar when auto-sizing\n\nAuto size took the width of the body and the title bar only, so a view\nwhose tab labels are wider than its content got a horizontal scrollbar\nunder the tab bar. The width is now the largest of the body, the title\nbar and the tab bar, measured the same way as the title bar so the\nfractional devicePixelRatio slack and exact border from #165 and #166\nstill apply. The tab bar is watched, so a label that grows (a count, an\nunread number) re-fits the window.\n\nAddresses #173\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T00:00:08Z",
          "tree_id": "a3f43b6d888b82b1d149c1c254e55e23e386d559",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/be5c7a73f72a37c1216247903483b3e35a42c8da"
        },
        "date": 1797120054068,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12511797.25976281,
            "unit": "iter/sec",
            "range": "stddev: 8.933629642201837e-9",
            "extra": "mean: 79.92456872810273 nsec\nrounds: 133941"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13195303.809184272,
            "unit": "iter/sec",
            "range": "stddev: 8.73659792221127e-9",
            "extra": "mean: 75.7845377765364 nsec\nrounds: 137704"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9974205.164773403,
            "unit": "iter/sec",
            "range": "stddev: 1.1213075189353683e-8",
            "extra": "mean: 100.25861544654904 nsec\nrounds: 104178"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3459391.412778215,
            "unit": "iter/sec",
            "range": "stddev: 4.204494497338324e-8",
            "extra": "mean: 289.0681858971566 nsec\nrounds: 194138"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 773342.8607934634,
            "unit": "iter/sec",
            "range": "stddev: 1.3238759464493498e-7",
            "extra": "mean: 1.293087517448577 usec\nrounds: 83837"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "16407d03814d902b8c5c9afada05d44ad1d2eaca",
          "message": "feat: show a view's submenu items as submenus (merges PR #175, addresses #171)\n\nVendor the view schema and the submenu example from core 11809546\n(endavis/bastproxy#1068). A view menu item with items becomes a\nMenuGroup in the window menu: its children keep their command, args,\nhint and checked behaviour, and docked and popped-out windows share the\npath. A submenu holds one level, counts toward the 32 item cap and is\ndropped when its label is a built-in group. Flat menus are unchanged.\n\nAddresses #171\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T00:11:17Z",
          "tree_id": "43a4c0efc1d2fa186075530c7678daeddda009ab",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/16407d03814d902b8c5c9afada05d44ad1d2eaca"
        },
        "date": 1797120715993,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9218329.358276214,
            "unit": "iter/sec",
            "range": "stddev: 1.1704018728820605e-8",
            "extra": "mean: 108.47952607618649 nsec\nrounds: 96007"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9365296.073768148,
            "unit": "iter/sec",
            "range": "stddev: 1.3813501454280954e-8",
            "extra": "mean: 106.77719018419113 nsec\nrounds: 98494"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6701624.115308309,
            "unit": "iter/sec",
            "range": "stddev: 2.368698123714715e-8",
            "extra": "mean: 149.21756022032503 nsec\nrounds: 70408"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2479814.9536750326,
            "unit": "iter/sec",
            "range": "stddev: 9.855894574189152e-8",
            "extra": "mean: 403.2558955731844 nsec\nrounds: 197824"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 546480.275361801,
            "unit": "iter/sec",
            "range": "stddev: 3.4252856914474484e-7",
            "extra": "mean: 1.829892212189988 usec\nrounds: 59362"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "73e61c70e964fdbcf2dd21c84b598581538543d3",
          "message": "feat: ask for a view link's prompt fields before running it (merges PR #178, addresses #172)\n\n* feat: ask for a view link's prompt fields before running it\n\nVendor the view schema and the prompt example from core 37f76172\n(endavis/bastproxy#1069, PR #1071). A link or view menu item with a\nprompt opens a dialog with one input per field (label, placeholder,\ndefault, optional marker). OK is disabled until the required fields are\nfilled, Enter submits, Escape and Cancel run nothing, and focus starts\non the first field. The typed values are appended positionally after the\nfixed args, trailing blank optional fields are dropped and the field\nname is never sent. Span links, main-output links, menu items and submenu\nchildren share the path, in docked and popped-out windows. A malformed\nprompt drops the link. Items without a prompt behave as before.\n\nAddresses #172\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* chore: pin the vendored prompt schema to the merged core commit\n\nCore PR #1071 merged as 0606e6a5. The vendored view-v1.schema.json and\nviews/prompt.json are byte-identical to the copies taken from 37f76172,\nso only the recorded commit changes in the two .source.json files.\n\nAddresses #172\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T11:14:31Z",
          "tree_id": "377df7a0546dec93cfb0bda190ce3c994714fada",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/73e61c70e964fdbcf2dd21c84b598581538543d3"
        },
        "date": 1797160504598,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10143376.951423004,
            "unit": "iter/sec",
            "range": "stddev: 1.0437914821132188e-8",
            "extra": "mean: 98.58649686283334 nsec\nrounds: 102000"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10401211.409380615,
            "unit": "iter/sec",
            "range": "stddev: 9.182081931747156e-9",
            "extra": "mean: 96.1426472976141 nsec\nrounds: 104669"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8221246.440034134,
            "unit": "iter/sec",
            "range": "stddev: 1.3518026946447569e-8",
            "extra": "mean: 121.63605692810836 nsec\nrounds: 85933"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2812534.8977288576,
            "unit": "iter/sec",
            "range": "stddev: 4.3611583856580474e-8",
            "extra": "mean: 355.5511438480309 nsec\nrounds: 195772"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 607263.8151694479,
            "unit": "iter/sec",
            "range": "stddev: 1.6000417285393309e-7",
            "extra": "mean: 1.6467307536197673 usec\nrounds: 63573"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "029f40a095615d58646e15e3a29d7dba80133487",
          "message": "feat: show a prompt field's choices as a dropdown and preselect the shown tab (merges PR #185, addresses #179)\n\nA prompt field with `choices` (core endavis/bastproxy#1073, vendored from\n88539adc) renders as a labelled select and sends the chosen value. With\n`default_selected_tab` the dialog preselects the choice equal to the id\nof the tab the invoking window shows, else `default`, else the first\nchoice (required) or a blank option (optional). Docked and popped-out\nwindows, menu items, submenu children, span links and plugin extra tabs\npass the shown tab; main-output links have none and use `default`. A\nmalformed `choices` or `default_selected_tab` drops the link. Only the\nview schema and views/prompt.json are vendored; the socket schema waits\nfor #169. Unit, e2e, a11y and integration tests and docs are updated.\n\nAddresses #179\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T17:59:12Z",
          "tree_id": "fdc70c9b96fcde269d45cdb8aa1d82a35f2188c6",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/029f40a095615d58646e15e3a29d7dba80133487"
        },
        "date": 1797184791799,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10468510.850589937,
            "unit": "iter/sec",
            "range": "stddev: 1.4495543851880478e-8",
            "extra": "mean: 95.52457023470978 nsec\nrounds: 112957"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10240916.822725076,
            "unit": "iter/sec",
            "range": "stddev: 1.960119140635651e-8",
            "extra": "mean: 97.64750727991002 nsec\nrounds: 106113"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7890921.518830085,
            "unit": "iter/sec",
            "range": "stddev: 2.4327808317044528e-8",
            "extra": "mean: 126.72791100680736 nsec\nrounds: 83557"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2885364.740864926,
            "unit": "iter/sec",
            "range": "stddev: 5.5474459450258245e-8",
            "extra": "mean: 346.57663408621147 nsec\nrounds: 189502"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 585663.4413113534,
            "unit": "iter/sec",
            "range": "stddev: 2.8980143249574755e-7",
            "extra": "mean: 1.7074652939936112 usec\nrounds: 62093"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a68790ea75b7326f76380b452b2c7cdd6c0e8384",
          "message": "feat: keep a view's newest lines in view when it sets follow_end (merges PR #187, addresses #184)\n\nVendor the view schema from core 40005d0c (endavis/bastproxy#1075) and\nrender the view-root follow_end flag. A flagged view starts at the bottom\nof its window, stays at the bottom when an update adds lines if the reader\nwas there, and keeps the reader's position if they scrolled up. Switching\na tab, in the window's tab bar or in a view's own tab strip, opens it at\nthe bottom. The flag is ignored together with center, and views without it\nare unchanged. The pinning logic follows the main output's, in a new\nview/follow.ts. A fixture plugin and an integration spec drive it against\na real proxy.\n\nAddresses #184\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T20:46:30Z",
          "tree_id": "5cf0d109ac7fe5b1fcf2e665ac190fdd33782d4c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/a68790ea75b7326f76380b452b2c7cdd6c0e8384"
        },
        "date": 1797194835901,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12608370.694170672,
            "unit": "iter/sec",
            "range": "stddev: 1.0335270612227344e-8",
            "extra": "mean: 79.31238890861115 nsec\nrounds: 132031"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13011858.97401722,
            "unit": "iter/sec",
            "range": "stddev: 9.868603319385925e-9",
            "extra": "mean: 76.8529694332573 nsec\nrounds: 137666"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10060131.45055519,
            "unit": "iter/sec",
            "range": "stddev: 1.2649759953234714e-8",
            "extra": "mean: 99.40227967347413 nsec\nrounds: 104243"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3482318.483124938,
            "unit": "iter/sec",
            "range": "stddev: 4.3628596109338054e-8",
            "extra": "mean: 287.1650036738246 nsec\nrounds: 193611"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 762889.5125391454,
            "unit": "iter/sec",
            "range": "stddev: 1.5438765414075544e-7",
            "extra": "mean: 1.3108058028896916 usec\nrounds: 83355"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1cfafb7cf7bef5125f942a81dee727a647611698",
          "message": "feat: start a prompt text field on the value picked in an earlier dropdown (merges PR #189, addresses #186)\n\nA prompt choice may carry fill and a text field may carry default_from,\nthe name of an earlier choices field (core endavis/bastproxy#1077).\nThe dialog starts that field on the picked choice's fill, else its\nlabel, including the tab preselected by default_selected_tab, and\nfollows later choice changes until the user types in the field. An\nempty fill starts it blank.\n\nVendor the updated view schema and prompt.json at core ea4733e1, parse\nand validate the two keys, add unit, e2e and a11y tests, a prompted\nitem to the menuview integration fixture, and the docs.\n\nAddresses #186\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T21:54:11Z",
          "tree_id": "f35693353e1164ae93e4020584adb4f301f0ab8e",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/1cfafb7cf7bef5125f942a81dee727a647611698"
        },
        "date": 1797198891437,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12680925.236574735,
            "unit": "iter/sec",
            "range": "stddev: 8.301773391125291e-9",
            "extra": "mean: 78.85859914352051 nsec\nrounds: 131234"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13052365.94091852,
            "unit": "iter/sec",
            "range": "stddev: 8.602941599353377e-9",
            "extra": "mean: 76.61446242976146 nsec\nrounds: 137024"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10100703.349186137,
            "unit": "iter/sec",
            "range": "stddev: 9.70048716311437e-9",
            "extra": "mean: 99.00300656593136 nsec\nrounds: 103703"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3490528.7440364296,
            "unit": "iter/sec",
            "range": "stddev: 3.905825302486957e-8",
            "extra": "mean: 286.48954738118135 nsec\nrounds: 193686"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 762432.0710676471,
            "unit": "iter/sec",
            "range": "stddev: 1.2608380659698429e-7",
            "extra": "mean: 1.3115922558185182 usec\nrounds: 82604"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "23f91b312f75dc09946056f30b38fbcd60967a4f",
          "message": "fix: ignore an unknown key on a prompt choice instead of dropping the item (merges PR #190, addresses #188)\n\nparsePromptChoices refused a choice carrying any key outside value, label\nand fill, so a core that adds a choice key hid the whole link or menu item\nin an older client. Unknown choice keys are now ignored and not copied; the\nknown keys are still validated. Prompt fields already behaved this way.\nOther key lists are unchanged: none is a runtime reject.\n\nAddresses #188\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T22:18:27Z",
          "tree_id": "6b8d0480de5457cfe5b0175d3223208cbf38c366",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/23f91b312f75dc09946056f30b38fbcd60967a4f"
        },
        "date": 1797200342290,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7734720.453913049,
            "unit": "iter/sec",
            "range": "stddev: 1.6686364653544005e-8",
            "extra": "mean: 129.2871547146986 nsec\nrounds: 80238"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8044991.494048347,
            "unit": "iter/sec",
            "range": "stddev: 1.3492595775202378e-8",
            "extra": "mean: 124.30093937822014 nsec\nrounds: 82693"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5159483.050587556,
            "unit": "iter/sec",
            "range": "stddev: 4.4929874543946995e-8",
            "extra": "mean: 193.81786706056167 nsec\nrounds: 54160"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2039682.0199988312,
            "unit": "iter/sec",
            "range": "stddev: 6.795355990835952e-8",
            "extra": "mean: 490.272498455702 nsec\nrounds: 193088"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 444389.0718089201,
            "unit": "iter/sec",
            "range": "stddev: 1.7128518096408113e-7",
            "extra": "mean: 2.2502803588968168 usec\nrounds: 45807"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "00b2af56671f9deb177160279fef988d9a8b35e2",
          "message": "feat: report the selected view tab to the proxy (merges PR #191, addresses #169)\n\nSend core's tab_selected message (topic, tab) when a view window shows a\ntab: on a click or key, on first render, when a server-set selected\nchanges the tab, and from popped-out windows (which have their own\nsocket). Nested tabs nodes report the tab id; core cannot tell duplicated\nids apart.\n\nThe connection keeps the tabs it has reported and sends each only once.\nIt forgets them when the socket drops, on unsubscribe, on topic_removed\nand on any tab_selected error, so a re-render after the proxy lost the\nstate reports again. tab_selected errors never change a topic's state.\nView-only sessions report too, as core accepts them.\n\nRe-vendor the socket schema from core ea4733e1, which also fixes the\nbyte-compare under BASTPROXY_CORE_DIR, and update types.ts to match.\n\nAddresses #169\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-13T22:43:23Z",
          "tree_id": "647099d14c42674f885f96c758bab69092bc1abe",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/00b2af56671f9deb177160279fef988d9a8b35e2"
        },
        "date": 1797201839585,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10302254.11253264,
            "unit": "iter/sec",
            "range": "stddev: 1.1364388402575264e-8",
            "extra": "mean: 97.0661361170955 nsec\nrounds: 103264"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10400393.360644603,
            "unit": "iter/sec",
            "range": "stddev: 1.0392104248929852e-8",
            "extra": "mean: 96.15020945111841 nsec\nrounds: 104559"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8484605.202523114,
            "unit": "iter/sec",
            "range": "stddev: 1.1118729128654165e-8",
            "extra": "mean: 117.86052222001143 nsec\nrounds: 85194"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2887732.341848276,
            "unit": "iter/sec",
            "range": "stddev: 7.314544541913292e-8",
            "extra": "mean: 346.29248199642905 nsec\nrounds: 189826"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 543912.2171517994,
            "unit": "iter/sec",
            "range": "stddev: 4.083461223545354e-7",
            "extra": "mean: 1.8385319698029727 usec\nrounds: 63316"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "b09034f0498213f2f385c7eaa84532fb674dd9b3",
          "message": "fix: fill the output and follow_end views from the bottom when they are not full (merges PR #193, addresses #181)\n\nWith less output than its panel holds, the main output sat at the top, under\nany window docked over it. Make the output scroller a flex column whose first\nline has an auto margin, so a short output rests at the bottom edge while a\ntaller one still scrolls from its start. A view that sets follow_end gets the\nsame rule on its follow wrapper; other views start at the top as before.\n\nAdd fill-from-bottom e2e specs (mock socket and real proxy), vitest structure\nchecks, and a resize command on the followview fixture for few-line views.\n\nAddresses #181\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-14T02:01:49Z",
          "tree_id": "99536d6502ea750e971885926f8a6d4f1cdc0598",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/b09034f0498213f2f385c7eaa84532fb674dd9b3"
        },
        "date": 1797213744215,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 16240451.581372317,
            "unit": "iter/sec",
            "range": "stddev: 8.138711667739829e-9",
            "extra": "mean: 61.57464249005199 nsec\nrounds: 172177"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 16149200.61223425,
            "unit": "iter/sec",
            "range": "stddev: 8.821555751545732e-9",
            "extra": "mean: 61.922569668397315 nsec\nrounds: 169263"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 12186983.062801553,
            "unit": "iter/sec",
            "range": "stddev: 9.6003360228423e-9",
            "extra": "mean: 82.05476243355994 nsec\nrounds: 125440"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4530065.200108399,
            "unit": "iter/sec",
            "range": "stddev: 5.012908182567353e-8",
            "extra": "mean: 220.74737466826554 nsec\nrounds: 47255"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 838119.1982238826,
            "unit": "iter/sec",
            "range": "stddev: 1.6138042654076287e-7",
            "extra": "mean: 1.1931477075327357 usec\nrounds: 88441"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9f5de9090aa8b28a01cf800e2e20c42827a4c392",
          "message": "feat: show the neighbouring tab when the open tab is removed from a view (merges PR #199, addresses #192)\n\nWhen a view update removes the tab a window or a nested strip is showing,\nshow the tab that took its place: the first surviving tab after the removed\ntab's old position, else the new last tab. A selected that changes in the\nsame update still wins. The new tab is saved and reported to the proxy, and\na follow_end view opens it at the bottom. A saved choice that names no tab\nat all keeps the fallback to the first tab.\n\nAdds an integration spec with a second view in the bpwce2e followview\nfixture, and updates one PluginWindow test that expected the old fallback\nto the first tab.\n\nAddresses #192\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-14T12:01:15Z",
          "tree_id": "60a7aecfbbc9d037b4824847da2e80817c0eb94f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/9f5de9090aa8b28a01cf800e2e20c42827a4c392"
        },
        "date": 1797249710166,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 14553053.861864273,
            "unit": "iter/sec",
            "range": "stddev: 8.7000749952345e-9",
            "extra": "mean: 68.71410011203643 nsec\nrounds: 158003"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15614453.129134918,
            "unit": "iter/sec",
            "range": "stddev: 1.3549074690164882e-8",
            "extra": "mean: 64.04322916273678 nsec\nrounds: 160026"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11089440.372356983,
            "unit": "iter/sec",
            "range": "stddev: 5.792547984528944e-8",
            "extra": "mean: 90.1758760065777 nsec\nrounds: 122071"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4118178.7254042258,
            "unit": "iter/sec",
            "range": "stddev: 5.456075030936598e-8",
            "extra": "mean: 242.82578942754446 nsec\nrounds: 45571"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 796935.0883870795,
            "unit": "iter/sec",
            "range": "stddev: 5.01093535609035e-7",
            "extra": "mean: 1.2548073419930657 usec\nrounds: 86230"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "83b2f70b3995bac9b2d6b3c26b81e6377d33ca0b",
          "message": "fix: say so when a plugin window command is not sent while disconnected (merges PR #201, addresses #182)\n\nRun, Reload and Unload in a plugin window ignored a refused send, so a\nclick while the client was reconnecting did nothing and said nothing.\nThey now show \"Not sent: the connection is not open.\" in the link\nresult region, like links, prompts and menu items already do. The\npre-send refusals of calls and requests share that text, and the input\nline clears its notice when the text is edited. Nothing is queued: a\ntyped command stays in the input line for resending.\n\nThe input line already refused visibly in the mocked case and against a\nreal proxy with a held reconnect (see the new integration test); the\nhalf-open socket case is not covered.\n\nAddresses #182\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-14T12:44:00Z",
          "tree_id": "3ceb73068702f100eb935ad65889c3d87ae7515c",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/83b2f70b3995bac9b2d6b3c26b81e6377d33ca0b"
        },
        "date": 1797252346857,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12428641.033477085,
            "unit": "iter/sec",
            "range": "stddev: 1.0265500813772174e-8",
            "extra": "mean: 80.45931951099534 nsec\nrounds: 122941"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13845431.449595029,
            "unit": "iter/sec",
            "range": "stddev: 8.01910082484575e-9",
            "extra": "mean: 72.22599047494828 nsec\nrounds: 143411"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10298390.892459944,
            "unit": "iter/sec",
            "range": "stddev: 1.0757468020999391e-8",
            "extra": "mean: 97.10254839250261 nsec\nrounds: 105698"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3581640.4173323917,
            "unit": "iter/sec",
            "range": "stddev: 4.37061863913107e-8",
            "extra": "mean: 279.20167394827445 nsec\nrounds: 191792"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 780915.5964888328,
            "unit": "iter/sec",
            "range": "stddev: 2.1250862735752555e-7",
            "extra": "mean: 1.280548121328628 usec\nrounds: 87828"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ce2751b584e032c9bcc17d551e150449194f4a0d",
          "message": "fix: keep an auto-width window refitting after its tab bar goes away (merges PR #206, addresses #205)\n\nfix: stop an auto-width window throwing on refit once its tab bar is gone\n\nSvelte 5 sets a bind:this ref to null, not undefined, when its element\nunmounts. WindowShell guarded its element refs with === undefined, so with\nauto width on and the tab bar unmounted, fit() passed null to\nmeasureTabsWidth and the tab-bar effect passed null to\nMutationObserver.observe, throwing on every refit.\n\nThe refs are now typed HTMLElement | null | undefined and every guard uses\n== null. Adds a component test and an integration spec that removes the tab\nbar of an auto-width window and asserts no page error.\n\nAddresses #205\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-14T14:51:46Z",
          "tree_id": "1f1ac25ebcf4ab8d96cc33f43192a2bba087f27f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/ce2751b584e032c9bcc17d551e150449194f4a0d"
        },
        "date": 1797259945236,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15366593.482800948,
            "unit": "iter/sec",
            "range": "stddev: 8.231186847125912e-9",
            "extra": "mean: 65.07623183493789 nsec\nrounds: 156275"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15094691.740944775,
            "unit": "iter/sec",
            "range": "stddev: 8.253118355051306e-9",
            "extra": "mean: 66.24845456681119 nsec\nrounds: 157011"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11606543.710758694,
            "unit": "iter/sec",
            "range": "stddev: 2.3921347341212728e-8",
            "extra": "mean: 86.15829353858801 nsec\nrounds: 119446"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4269296.63294296,
            "unit": "iter/sec",
            "range": "stddev: 1.8043513546167896e-8",
            "extra": "mean: 234.23062063285795 nsec\nrounds: 44938"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 779978.6869896491,
            "unit": "iter/sec",
            "range": "stddev: 1.0839404751378558e-7",
            "extra": "mean: 1.2820863142549825 usec\nrounds: 82933"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "42d56ffdb6cdfe078f72dd4b9d4eeb17a3250049",
          "message": "fix: close a window missing from a loaded layout the same way as a listed-closed one (merges PR #207, addresses #204)\n\nfix: close a window the loaded layout lacks as a listed-closed one is\n\nLoading a layout with no entry for an open window closed it with\n{ ...state, open: false }, which kept in-memory fields a stored closed\nwindow drops (poppedOut). The page then differed from what a refresh\nloads, and a stale poppedOut kept the reopened window hidden.\n\napply now rebuilds the closed state from its record, as a topic listed\nas closed gets. The original report was not reproduced live, so this\nmay not be its whole cause; retest #204 after merging.\n\nAddresses #204\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-14T15:33:15Z",
          "tree_id": "5ad6207e7b95a03c11d288cfa3b9c2fa82654fa2",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/42d56ffdb6cdfe078f72dd4b9d4eeb17a3250049"
        },
        "date": 1797262432449,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15612344.015101772,
            "unit": "iter/sec",
            "range": "stddev: 1.0244345170203707e-8",
            "extra": "mean: 64.05188093682173 nsec\nrounds: 158756"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 15843094.942055311,
            "unit": "iter/sec",
            "range": "stddev: 1.3445035778093488e-8",
            "extra": "mean: 63.118980455359875 nsec\nrounds: 162602"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11544327.551269175,
            "unit": "iter/sec",
            "range": "stddev: 2.834655443308757e-8",
            "extra": "mean: 86.62262878101208 nsec\nrounds: 121330"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4360055.903801206,
            "unit": "iter/sec",
            "range": "stddev: 1.810084623287883e-8",
            "extra": "mean: 229.35485738340535 nsec\nrounds: 45121"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 839881.7303095496,
            "unit": "iter/sec",
            "range": "stddev: 2.2501598143867176e-7",
            "extra": "mean: 1.1906438298538018 usec\nrounds: 88207"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ff705896ef1e461c7bfb1fc9c554415ba5e6465a",
          "message": "fix: redraw a reopened window while auto-width windows update live (merges PR #208, addresses #204)\n\nfix: defer an auto-width window's refit write out of the effect flush\n\nSvelte 5.59.2 and 5.61.0 leave App.svelte's keyed {#each openTopics}\nunsubscribed from its $derived when an item's teardown reads a dirty\nderived while an effect writes state. WindowShell's $effect called fit(),\nwhich called onmove and so windowStore.set inside the flush; with\nauto-width windows under live topic updates, a window closed and then\nreopened (Enable twice, or loading a layout) was never drawn again.\n\nfit() now takes a defer flag. The effect path queues the onmove write\nwith queueMicrotask, skipping it if the window was destroyed or a newer\nrect replaced it. The DOM apply and the current rect stay synchronous,\nand the MutationObserver and other callers still write synchronously.\n\nAdds component tests for the deferred write, a destroy before it runs and\na stale rect, and an integration spec that closes and reopens auto-width\nwindows under a 30 ms topic load (the spec fails on main, passes here).\n\nThe owner approved the timing edits to 7 existing auto width tests\n(async plus await tick() before the onmove assertion, expected values\nunchanged) and the coordinator applied them, as recorded on #204.\n\nAddresses #204\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-14T17:34:46Z",
          "tree_id": "0ee9cf790b117e086a337282caca8e989065a0f0",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/ff705896ef1e461c7bfb1fc9c554415ba5e6465a"
        },
        "date": 1797269724781,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9344059.638699211,
            "unit": "iter/sec",
            "range": "stddev: 1.2192291950524097e-8",
            "extra": "mean: 107.01986488382582 nsec\nrounds: 86148"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9278467.224901358,
            "unit": "iter/sec",
            "range": "stddev: 1.0374189989536119e-8",
            "extra": "mean: 107.77642209224179 nsec\nrounds: 93932"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7256888.173134725,
            "unit": "iter/sec",
            "range": "stddev: 1.282327817524064e-8",
            "extra": "mean: 137.80011158254277 nsec\nrounds: 73309"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2529629.3788253744,
            "unit": "iter/sec",
            "range": "stddev: 6.159073179270453e-8",
            "extra": "mean: 395.31482689545095 nsec\nrounds: 185943"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 498868.0957689792,
            "unit": "iter/sec",
            "range": "stddev: 1.8666835715893675e-7",
            "extra": "mean: 2.0045378898374966 usec\nrounds: 54413"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "4e9031338fd8f5802e79449e6d8f81cb9030a7e9",
          "message": "fix: stamp the web client build with its git version, not the last synced one (merges PR #209, addresses #203)\n\nfix: stamp the web client version from git, not the last environment sync\n\nhatch-vcs writes the installed package metadata only on install or sync, so\nin a git checkout `doit web_build` stamped the commit the environment was\nlast synced at. `_build_env` now works the version out from git in the form\nhatch-vcs uses (tag, next dev version past a tag, dirty date suffix), as\ncore's packageversion.git_version does, and falls back to the installed\nmetadata when the project is not a tracked checkout or git fails.\n`_check_build_version` reads the same `_build_env` value, so it checks the\nbundle against what the build stamped.\n\nAddresses #203\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-15T09:05:37Z",
          "tree_id": "cd4d7f8aad59b67cd7d8d0c773f8e3292ff2e013",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/4e9031338fd8f5802e79449e6d8f81cb9030a7e9"
        },
        "date": 1797325579532,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12592768.933729272,
            "unit": "iter/sec",
            "range": "stddev: 8.876076013146461e-9",
            "extra": "mean: 79.41065267397519 nsec\nrounds: 133405"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12984519.317629298,
            "unit": "iter/sec",
            "range": "stddev: 8.785298380776743e-9",
            "extra": "mean: 77.01478780521997 nsec\nrounds: 135300"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9992825.858661106,
            "unit": "iter/sec",
            "range": "stddev: 1.0993310201077167e-8",
            "extra": "mean: 100.0717929186435 nsec\nrounds: 103853"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3439123.2770148357,
            "unit": "iter/sec",
            "range": "stddev: 4.865280028708943e-7",
            "extra": "mean: 290.77178090225414 nsec\nrounds: 191315"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 763771.6493468708,
            "unit": "iter/sec",
            "range": "stddev: 1.3033068914659325e-7",
            "extra": "mean: 1.3092918555632913 usec\nrounds: 83161"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f178899282a58a4fd0b82e30f4e3abe9e36e0b56",
          "message": "feat: show a multi-select prompt field as a checkbox list (merges PR #210, addresses #202)\n\nA prompt field with `multiple: true` (core #1086) now shows as a\nfieldset and legend with one checkbox per choice, plus All and None\nbuttons (owner decision on #202). The ticks start from the field's\ndefault list, or from the picked source choice's list fill through\ndefault_from, and follow the source until the user changes a tick.\nOK appends the ticked values as separate args in choice order, nothing\nticked appends nothing, and required means at least one tick. A long\nlist scrolls inside the dialog. It works from menu items, submenu\nchildren and links, docked or popped out.\n\nVendors core d1d84159 (view and socket schemas, prompt.json). The owner\napproved the resulting changes to existing schema-test assertions in\nschema.test.ts, recorded on #202; the coordinator applied them.\n\nAddresses #202\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-15T09:20:40Z",
          "tree_id": "38d7b26a759224c62ce3238bfa26711c7927adb0",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/f178899282a58a4fd0b82e30f4e3abe9e36e0b56"
        },
        "date": 1797326489322,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8102270.876814328,
            "unit": "iter/sec",
            "range": "stddev: 1.2601292928624314e-8",
            "extra": "mean: 123.42218807589195 nsec\nrounds: 82488"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8203210.95309689,
            "unit": "iter/sec",
            "range": "stddev: 1.6892496151476536e-8",
            "extra": "mean: 121.90348458885825 nsec\nrounds: 85815"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5417097.257044863,
            "unit": "iter/sec",
            "range": "stddev: 1.8407101789894507e-8",
            "extra": "mean: 184.60071003885216 nsec\nrounds: 55504"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2143116.2554959785,
            "unit": "iter/sec",
            "range": "stddev: 6.310113441043352e-8",
            "extra": "mean: 466.61024451451016 nsec\nrounds: 184502"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 451233.66947095765,
            "unit": "iter/sec",
            "range": "stddev: 1.9278782946578806e-7",
            "extra": "mean: 2.2161466833191668 usec\nrounds: 46839"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "87874d61933d7a416141addc6f66a54adedea1f8",
          "message": "fix: raise each load window before clicking its menu in the live reopen spec (merges PR #214, addresses #213)\n\nfix: reach each window's menu in the auto-width live reopen spec however the windows overlap\n\nThe four load windows grow as their content ticks in and can cover one\nanother, so a pointer click on one window's \"M\" menu button sometimes\nlanded on a neighbour and Playwright retried until the test timeout.\nThe spec now focuses the menu button first, which raises its window as\na user raises one by working in it, then clicks it. No assertion changes\nand no force click.\n\nAddresses #213\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-15T10:24:55Z",
          "tree_id": "c9aafac01768e34c9b6ea8f09ca612b00b5305da",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/87874d61933d7a416141addc6f66a54adedea1f8"
        },
        "date": 1797330343495,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12472917.245058363,
            "unit": "iter/sec",
            "range": "stddev: 1.0107534140408903e-8",
            "extra": "mean: 80.17370598655975 nsec\nrounds: 133851"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12920281.87136113,
            "unit": "iter/sec",
            "range": "stddev: 9.210523994624134e-9",
            "extra": "mean: 77.39769224513456 nsec\nrounds: 134880"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9721864.073923424,
            "unit": "iter/sec",
            "range": "stddev: 1.1983640159432419e-8",
            "extra": "mean: 102.8609320595482 nsec\nrounds: 100412"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3489550.220951915,
            "unit": "iter/sec",
            "range": "stddev: 3.934657939435368e-8",
            "extra": "mean: 286.56988341815867 nsec\nrounds: 192939"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 750881.658589537,
            "unit": "iter/sec",
            "range": "stddev: 1.398510299845742e-7",
            "extra": "mean: 1.331767780662547 usec\nrounds: 81209"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "0bc3a08b55bb037ef55389f72b30bacba0618ed2",
          "message": "feat: notice a dead connection and hold commands until the link answers (merges PR #215, addresses #200)\n\n* feat: notice a dead connection with a heartbeat so commands are not lost\n\nPing the proxy while the connection is idle, and treat a missing pong\nas a dead socket: close it, start the normal reconnect, and refuse new\ncommands with \"Not sent: the connection is not open.\" while keeping the\ntext in the input line.\n\nAny inbound frame counts as liveness, so a busy connection sends no\npings. A ping goes out after 15 s of silence and the pong is due within\n5 s, so a dead socket is noticed about 20 s after the last frame, far\ninside core's limit of 5 pings at once and then 1 per second. An older\nproxy that answers unknown_type for the ping still proves the link is\nalive and shows no message.\n\nRe-vendor socket-v1.schema.json from core b672a776 (ping and pong).\n\nAddresses #200\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* feat: probe the link before sending a command after a quiet spell\n\nWhen a command is sent and nothing has been heard for 3 s, ping first\nand hold the command until any frame arrives. A pong or other traffic\nreleases the held commands in order. If the pong is overdue, every held\ncommand is refused with \"Not sent: the connection is not open.\" and the\nsocket is dropped and reconnected as the heartbeat already does. A\ncommand sent soon after something was heard goes at once.\n\nsendInput now returns a Promise when it holds, so InputLine keeps its\ntext until the line is really sent, clears it only when it still holds\nthat text, shows the not-sent message on a refusal and ignores the same\ntext pressed again while it waits. Calls and requests are held the same\nway. Pings stay at least 3 s apart, inside core's burst of 5 and then\n1 per second.\n\nAddresses #200\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T15:24:17Z",
          "tree_id": "3a86b54d5b0f6ffcc02f0aa78d08a2fcdadf2d48",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/0bc3a08b55bb037ef55389f72b30bacba0618ed2"
        },
        "date": 1797434700101,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10133526.13599844,
            "unit": "iter/sec",
            "range": "stddev: 2.1505308537816008e-8",
            "extra": "mean: 98.68233293913259 nsec\nrounds: 102313"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10966924.971766798,
            "unit": "iter/sec",
            "range": "stddev: 8.604733038905882e-9",
            "extra": "mean: 91.18326263509557 nsec\nrounds: 111695"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7798707.4917217735,
            "unit": "iter/sec",
            "range": "stddev: 1.0562568937437213e-8",
            "extra": "mean: 128.22637610930875 nsec\nrounds: 86007"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2949249.9401476528,
            "unit": "iter/sec",
            "range": "stddev: 5.5910481830716876e-8",
            "extra": "mean: 339.06926177641475 nsec\nrounds: 193163"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 606118.403528883,
            "unit": "iter/sec",
            "range": "stddev: 1.3937620854489717e-7",
            "extra": "mean: 1.6498426613973411 usec\nrounds: 63200"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e74292ca6af7a20339f9804b1959b49f3f50b4db",
          "message": "fix: wait for the whole link output in the caret spec and capture socket frames on failure (merges PR #217, addresses #180)\n\n* fix: wait for the whole link output before the caret test presses a link\n\nThe test measured the link box as soon as the link rendered, then pressed\nthe mouse there. Lines that arrive after the link shift the pinned log, so\nthe press landed off the link and no Link result appeared. Wait for the\ncommand's last line first. Only the test was at fault; no assertion changed.\n\nview-menu.spec.ts:7 is not explained by this and stays open on the issue.\n\nAddresses #180\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n* test: attach the socket frames of a failed integration spec to its report\n\nThe Link result flake in #180 left no record of whether the Greet call went\nout or what came back. Specs now import test from e2e-integration/frames.ts,\nwhose automatic fixture records every page's WebSocket frames with\ntimestamps and direction through the passive page websocket events (no\nrouteWebSocket, so no frame is delayed) and writes them to the test's output\ndirectory only when the test fails. The CI job already uploads that\ndirectory. The passwords and the values of secret-looking keys are redacted.\n\nAddresses #180\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\n---------\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T16:28:48Z",
          "tree_id": "37778008092ba37768816d3d44b155b5f2f23779",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/e74292ca6af7a20339f9804b1959b49f3f50b4db"
        },
        "date": 1797438561939,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10273758.13580047,
            "unit": "iter/sec",
            "range": "stddev: 9.612810125188173e-9",
            "extra": "mean: 97.33536518787105 nsec\nrounds: 101482"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10564342.57820633,
            "unit": "iter/sec",
            "range": "stddev: 1.4701269385631473e-8",
            "extra": "mean: 94.65804356467443 nsec\nrounds: 103157"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7902746.841123361,
            "unit": "iter/sec",
            "range": "stddev: 1.1822653430493204e-8",
            "extra": "mean: 126.53828094256045 nsec\nrounds: 83348"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3004928.608237434,
            "unit": "iter/sec",
            "range": "stddev: 4.269996880947472e-8",
            "extra": "mean: 332.7866083935213 nsec\nrounds: 193499"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 610212.2079177124,
            "unit": "iter/sec",
            "range": "stddev: 1.2572775927706358e-7",
            "extra": "mean: 1.6387741625366676 usec\nrounds: 63764"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "38fd8dd5c3224a337adad794356e8d78d187bdf8",
          "message": "feat: list only the source choice's subset in a dependent multi-select (merges PR #218, addresses #216)\n\nA choice of the source dropdown of a multi-select prompt field may carry\noptions (core bastproxy#1098): the subset of the multi field's choices to\nlist while that choice is picked.\n\n- Re-vendor the socket and view schemas and the prompt.json example from\n  core 21fec2fc.\n- parsePrompt keeps options and refuses one where a list fill is not allowed,\n  that names an unknown choice value, or that lacks a fill entry.\n- The dialog lists only the picked choice's subset in choices order with its\n  fill ticks; All ticks only listed boxes; a pick clears ticks on hidden\n  choices; only ticked listed choices are sent. No options lists the whole\n  list; an empty list lists nothing.\n- Unit, mocked e2e and integration tests, run against core 21fec2fc.\n\nAddresses #216\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T16:56:25Z",
          "tree_id": "2eb113dd9dc98ca39896ae3b5499b1243b0c17a2",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/38fd8dd5c3224a337adad794356e8d78d187bdf8"
        },
        "date": 1797440233807,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12388153.556914872,
            "unit": "iter/sec",
            "range": "stddev: 9.83918468135786e-9",
            "extra": "mean: 80.72227999158244 nsec\nrounds: 131597"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12917060.08225493,
            "unit": "iter/sec",
            "range": "stddev: 9.204860187294022e-9",
            "extra": "mean: 77.41699687328776 nsec\nrounds: 135925"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9621430.58807713,
            "unit": "iter/sec",
            "range": "stddev: 1.106747286103146e-8",
            "extra": "mean: 103.93464785155747 nsec\nrounds: 99177"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3473487.992367741,
            "unit": "iter/sec",
            "range": "stddev: 4.141459828181066e-8",
            "extra": "mean: 287.89505021963214 nsec\nrounds: 194818"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 765659.5921792617,
            "unit": "iter/sec",
            "range": "stddev: 1.3730931724731646e-7",
            "extra": "mean: 1.3060634389151269 usec\nrounds: 83753"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a0dc5966492cf95459d3e0117dc91e2143540452",
          "message": "feat: open a window on its first data only when its topic asks (merges PR #223, addresses #219)\n\nfeat: open a window on its first data only when its topic asks (addresses #219)\n\nRead the provider hint open_on_first_view. A topic with the hint and no\nstored window state is watched until it has non-empty data, then its\nwindow opens once and the state is saved, so a window the user closes\nstays closed. open_on_change wins when both are set, a stored state\n(including a layout that closes the window) or autoOpen false keeps it\nclosed, and a topic without the hint behaves as before.\n\nRe-vendor socket-v1.schema.json from core 80de96de (bastproxy#1101).\nAdd unit, mocked e2e and integration tests.\n\nAddresses #219\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T20:36:48Z",
          "tree_id": "bb55752f2f6c65bb838894553e3563f67ec399f2",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/a0dc5966492cf95459d3e0117dc91e2143540452"
        },
        "date": 1797453468185,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12399514.601045478,
            "unit": "iter/sec",
            "range": "stddev: 9.202863350000847e-9",
            "extra": "mean: 80.64831827494956 nsec\nrounds: 130277"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12710381.630579058,
            "unit": "iter/sec",
            "range": "stddev: 1.4920551659373828e-8",
            "extra": "mean: 78.67584381527669 nsec\nrounds: 133726"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9571966.363641387,
            "unit": "iter/sec",
            "range": "stddev: 1.0607674283727994e-8",
            "extra": "mean: 104.47174196082088 nsec\nrounds: 99543"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3503438.5499494993,
            "unit": "iter/sec",
            "range": "stddev: 3.968867770720377e-8",
            "extra": "mean: 285.4338632582594 nsec\nrounds: 196079"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 778012.6229771753,
            "unit": "iter/sec",
            "range": "stddev: 1.3777444968127968e-7",
            "extra": "mean: 1.2853261894046895 usec\nrounds: 83278"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "372bdff5d4f017d80b4a94426229cd5754f3ff0e",
          "message": "feat: show a colour picker for a colour prompt field (merges PR #224, addresses #220)\n\nParse the prompt field kind \"colour\" (core #1102) with core's rules and\nshow it as a keyboard-accessible picker: 16 named colours and the 256\npalette as native radio groups, with arrow, Home and End keys in the\ngrid. The picker starts on the field's default or the fill of the picked\nchoice, and sends the chosen @ code in the field's place in the args.\n\nThe schemas and the prompt example are re-vendored from core 484a3273.\nThe provider hint key open_on_first_view that came with it belongs to\nthat merges.\n\nAddresses #220\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T20:42:14Z",
          "tree_id": "2be11afc6fff0744a9fe0931932db8dfa463a12a",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/372bdff5d4f017d80b4a94426229cd5754f3ff0e"
        },
        "date": 1797453771996,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10169664.111496968,
            "unit": "iter/sec",
            "range": "stddev: 1.281634207088699e-8",
            "extra": "mean: 98.33166455020711 nsec\nrounds: 103157"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10492165.449761374,
            "unit": "iter/sec",
            "range": "stddev: 1.1248008916290563e-8",
            "extra": "mean: 95.3092099803614 nsec\nrounds: 104124"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8164817.4228710085,
            "unit": "iter/sec",
            "range": "stddev: 1.253560466695008e-8",
            "extra": "mean: 122.47671297570403 nsec\nrounds: 83209"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2942586.530295371,
            "unit": "iter/sec",
            "range": "stddev: 4.842104048912804e-8",
            "extra": "mean: 339.83707520730815 nsec\nrounds: 191682"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 595941.9952058897,
            "unit": "iter/sec",
            "range": "stddev: 1.3804148967161604e-7",
            "extra": "mean: 1.6780156593168332 usec\nrounds: 62838"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f0f9c9506e37d1b8102e8f3894ecc7bc1804ad4e",
          "message": "feat: copy a window's text from its window menu (merges PR #225, addresses #221)\n\nAdd a \"Copy text\" item as the last entry of every window's own menu. It\ncopies the shown tab's text to the clipboard as plain text, keeping lines\nand tabs and dropping colours. Success shows \"Copied\" in the title bar;\na missing or refused clipboard shows a selected read-only box to copy by\nhand.\n\nAddresses #221\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T21:13:05Z",
          "tree_id": "c9c377256add57293bf770a122e05e5ec4749969",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/f0f9c9506e37d1b8102e8f3894ecc7bc1804ad4e"
        },
        "date": 1797455629043,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 10854845.708880903,
            "unit": "iter/sec",
            "range": "stddev: 1.0801655486231781e-8",
            "extra": "mean: 92.12475486241587 nsec\nrounds: 111570"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10484754.007174019,
            "unit": "iter/sec",
            "range": "stddev: 2.7820261962629328e-8",
            "extra": "mean: 95.37658196995052 nsec\nrounds: 108308"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 8284645.037303305,
            "unit": "iter/sec",
            "range": "stddev: 1.1955630213179916e-8",
            "extra": "mean: 120.70523184726635 nsec\nrounds: 85056"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2969975.412738847,
            "unit": "iter/sec",
            "range": "stddev: 4.847299794566384e-8",
            "extra": "mean: 336.7031241103177 nsec\nrounds: 193163"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 602696.7033717711,
            "unit": "iter/sec",
            "range": "stddev: 2.438305531580461e-7",
            "extra": "mean: 1.6592093409596003 usec\nrounds: 64169"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "263d480fcff861c4481d38debcfd5c330149b0f7",
          "message": "feat: carry out window actions a plugin sends (merges PR #226, addresses #222)\n\nHandle the window_action socket message and view menu items that carry\nwindow_action, vendored from core fa67d138. show, hide, toggle, front,\nback, shade, lock, titlebar, tabline, resize, header_shade, max_lines,\nmax_tabs and position change the topic's window, persisted like the\nclient's own window options; unknown topics are ignored.\n\nAdds the lock, titlebar, tabline, resize, header_shade, max_lines and\nmax_tabs window options, unit, e2e and integration tests, and docs.\n\nAddresses #222\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-16T21:33:42Z",
          "tree_id": "6f5dd591053734a678d22af8d659728e44496951",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/263d480fcff861c4481d38debcfd5c330149b0f7"
        },
        "date": 1797456872942,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12867419.121381713,
            "unit": "iter/sec",
            "range": "stddev: 8.342486628805197e-9",
            "extra": "mean: 77.71566236917752 nsec\nrounds: 132328"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13288849.451361712,
            "unit": "iter/sec",
            "range": "stddev: 7.712327598506259e-9",
            "extra": "mean: 75.25105944348927 nsec\nrounds: 137761"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9758352.652577864,
            "unit": "iter/sec",
            "range": "stddev: 1.1606719410528086e-8",
            "extra": "mean: 102.4763129190489 nsec\nrounds: 99751"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3501871.318763315,
            "unit": "iter/sec",
            "range": "stddev: 4.035415104345039e-8",
            "extra": "mean: 285.56160663069414 nsec\nrounds: 195542"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 785710.0920423737,
            "unit": "iter/sec",
            "range": "stddev: 1.3096978672014586e-7",
            "extra": "mean: 1.2727340658188588 usec\nrounds: 84689"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "61f51a65eeb81b24fa7b08112ec815fa3b150437",
          "message": "chore: synchronize with pyproject-template e543f1d (merges PR #229, addresses #228)\n\nSyncs the following template improvements:\n- endavis/pyproject-template#1401, #1399 (accept triaged equivalent mutants\n  in the weekly mutation issue; .config/mutation-accepted.toml, per-shard\n  survivor diffs)\n- endavis/pyproject-template#1397 (projects declare extra doit naming\n  targets in pyproject.toml; the local `web` target moves there from\n  tools/doit/naming.py)\n- endavis/pyproject-template#1396 (doit task rename in consumer notes)\n- endavis/pyproject-template#1395 (full-matrix label tests every Python\n  version on every OS)\n- endavis/pyproject-template#1394 (hook blocks name-based and broadcast\n  process kills)\n- endavis/pyproject-template#1393 (isolate the click context per test)\n- endavis/pyproject-template#1392, #1390, #1389, #1388 (create-issue and\n  create-pr skills, --print-template)\n- dev dependency floors raised to the versions already locked\n\npip-licenses 5 -> 6 is held back for Dependabot (major bump). The new\nmutation workflow tests use this project's package name in place of the\ntemplate placeholder.\n\nAddresses #228\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-17T17:03:55Z",
          "tree_id": "fd99e5de9c77038f946e2faae754972b681a97d6",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/61f51a65eeb81b24fa7b08112ec815fa3b150437"
        },
        "date": 1797527075503,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 15011433.782481812,
            "unit": "iter/sec",
            "range": "stddev: 7.57590171057531e-9",
            "extra": "mean: 66.61588856135712 nsec\nrounds: 154345"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 14959828.38698534,
            "unit": "iter/sec",
            "range": "stddev: 7.053486505159561e-9",
            "extra": "mean: 66.84568660359595 nsec\nrounds: 148368"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 11730080.939857192,
            "unit": "iter/sec",
            "range": "stddev: 7.582433093051263e-9",
            "extra": "mean: 85.25090364910768 nsec\nrounds: 118442"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 4214386.573462052,
            "unit": "iter/sec",
            "range": "stddev: 2.253298653632394e-8",
            "extra": "mean: 237.28245678670993 nsec\nrounds: 43968"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 828493.0745861,
            "unit": "iter/sec",
            "range": "stddev: 1.06258406999845e-7",
            "extra": "mean: 1.2070106928770428 usec\nrounds: 85412"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "33e05ff65625d47e1030ecf64d86f04faf280b38",
          "message": "chore: synchronize with pyproject-template 051310f (merges PR #244, addresses #243)\n\nTakes the 57 template commits since e543f1d. The main changes:\n- the dangerous-command hook is split into an entry file and command_hook/,\n  blocks more destructive, hook-skipping and release commands, and protects\n  local environment files\n- .github/repo-settings.toml with doit repo_settings_check and\n  repo_settings_sync; GitHub settings are not changed by this commit\n- release.yml publishes only from a release tag, and package_publish checks\n  the tree and tag before it builds; it still builds the web app first\n- the breaking-change check needs a BREAKING CHANGE footer in a commit message\n- doit pr_merge --keep-branch, safer gh retries and checked tool downloads\n- manage.py check compares three versions by default\n\nProject-specific changes: ci-complete fails when the integration job is\nskipped, and the settings file has no Pages table.\n\nAddresses #243\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sbBxFsEQW16MiZv7Je\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T13:07:44Z",
          "tree_id": "c2b7548a475bd9b7dc90f508a84e93c346c76f05",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/33e05ff65625d47e1030ecf64d86f04faf280b38"
        },
        "date": 1797944909502,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9912993.812821506,
            "unit": "iter/sec",
            "range": "stddev: 1.3604370147869082e-8",
            "extra": "mean: 100.87769839083285 nsec\nrounds: 101164"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10165239.07538005,
            "unit": "iter/sec",
            "range": "stddev: 1.0308450097078578e-8",
            "extra": "mean: 98.37446936412687 nsec\nrounds: 103800"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7893966.795773542,
            "unit": "iter/sec",
            "range": "stddev: 1.125600172312624e-8",
            "extra": "mean: 126.67902283746668 nsec\nrounds: 81051"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2944109.0610593255,
            "unit": "iter/sec",
            "range": "stddev: 3.924513195266103e-8",
            "extra": "mean: 339.66133022266104 nsec\nrounds: 192013"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 605372.7446545449,
            "unit": "iter/sec",
            "range": "stddev: 1.2803519614793665e-7",
            "extra": "mean: 1.6518748305569133 usec\nrounds: 63001"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "6d3dee55c05f5f414012efc5dd1ffadf40a39440",
          "message": "chore: make lint pass with the minimatch advisory and mypy 2.5 (merges PR #253, addresses #251)\n\nchore: update minimatch and fix two typing errors for mypy 2.5\n\nThe dependency audit fails on minimatch 11.0.9, a development\ndependency, since an advisory published on 2026-12-30. Update it to\n11.0.31.\n\nmypy 2.5.0 reports two helpers in test_hook_persistence.py that return\nAny. Return bool(blocked), which passes with 2.4.1 too.\n\nAddresses #251\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T13:43:09Z",
          "tree_id": "f2cdc6527a11f82bb14f78beb51e5a8850d5c6e5",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/6d3dee55c05f5f414012efc5dd1ffadf40a39440"
        },
        "date": 1798638246149,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12913721.190845495,
            "unit": "iter/sec",
            "range": "stddev: 8.523859864487739e-9",
            "extra": "mean: 77.43701333035574 nsec\nrounds: 133905"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13140834.28330609,
            "unit": "iter/sec",
            "range": "stddev: 8.893151780729537e-9",
            "extra": "mean: 76.09866911345077 nsec\nrounds: 138141"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9449748.283564676,
            "unit": "iter/sec",
            "range": "stddev: 1.1314271756403838e-8",
            "extra": "mean: 105.82292458934954 nsec\nrounds: 100503"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3615353.5503928023,
            "unit": "iter/sec",
            "range": "stddev: 3.760787377938097e-8",
            "extra": "mean: 276.59812133486963 nsec\nrounds: 191865"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 758220.4261273766,
            "unit": "iter/sec",
            "range": "stddev: 1.440294841460692e-7",
            "extra": "mean: 1.3188776845639947 usec\nrounds: 82844"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "2b3b183575086ca6912dade45bc85e03e1d9f9ab",
          "message": "refactor: replace the Svelte syntax that 5.63 deprecates (merges PR #255, addresses #252)\n\nSvelte 5.63 warns about class: directives, {@const} and use: actions, and\nsvelte-check fails on warnings. Use class objects, declaration tags with\n$derived and an attachment, which work in 5.60 too. Nothing changes for\nthe user.\n\njsdom 31.3 has a real setPointerCapture, which throws for the made-up\npointer events of the window tests. Stand in for it there, and test that\na drag captures its pointer.\n\nAddresses #252\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T13:53:34Z",
          "tree_id": "05e39d256a7ec4d9c0143f43d1a0ff16fe0efd83",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/2b3b183575086ca6912dade45bc85e03e1d9f9ab"
        },
        "date": 1798638866795,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8247929.3451417405,
            "unit": "iter/sec",
            "range": "stddev: 1.2013195253810669e-8",
            "extra": "mean: 121.24255169438713 nsec\nrounds: 85551"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 8420618.246504229,
            "unit": "iter/sec",
            "range": "stddev: 1.0764104882866583e-8",
            "extra": "mean: 118.75612582427 nsec\nrounds: 87789"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 6658504.379797081,
            "unit": "iter/sec",
            "range": "stddev: 1.3042306977538882e-8",
            "extra": "mean: 150.183876582578 nsec\nrounds: 68710"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2089720.3573870887,
            "unit": "iter/sec",
            "range": "stddev: 5.501623877467604e-8",
            "extra": "mean: 478.53292736754696 nsec\nrounds: 187372"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 492435.1430623951,
            "unit": "iter/sec",
            "range": "stddev: 1.7726476370369534e-7",
            "extra": "mean: 2.030724277274607 usec\nrounds: 53651"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "49699333+dependabot[bot]@users.noreply.github.com",
            "name": "dependabot[bot]",
            "username": "dependabot[bot]"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "7534b81b9f66aaf35be1852e18a8163ebeb2c1c3",
          "message": "chore(deps): Bump pymdown-extensions from 13.1.2 to 14.0.1 (merges PR #250)\n\nBumps [pymdown-extensions](https://github.com/facelessuser/pymdown-extensions) from 13.1.2 to 14.0.1.\n- [Release notes](https://github.com/facelessuser/pymdown-extensions/releases)\n- [Commits](https://github.com/facelessuser/pymdown-extensions/compare/13.1.2...14.0.1)\n\n---\nupdated-dependencies:\n- dependency-name: pymdown-extensions\n  dependency-version: 14.0.1\n  dependency-type: direct:production\n  update-type: version-update:semver-major\n...\n\nSigned-off-by: dependabot[bot] <support@github.com>\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
          "timestamp": "2026-12-30T17:25:35Z",
          "tree_id": "7e597306337d27df0d187ee4e47c69f55bc09538",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/7534b81b9f66aaf35be1852e18a8163ebeb2c1c3"
        },
        "date": 1798651585886,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 7668434.84426519,
            "unit": "iter/sec",
            "range": "stddev: 2.2194332913155532e-8",
            "extra": "mean: 130.40470712844956 nsec\nrounds: 78840"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 7439122.442660086,
            "unit": "iter/sec",
            "range": "stddev: 1.3039557855387914e-8",
            "extra": "mean: 134.42445768407322 nsec\nrounds: 78469"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 4702572.973829178,
            "unit": "iter/sec",
            "range": "stddev: 1.7630940513118678e-8",
            "extra": "mean: 212.64954431652916 nsec\nrounds: 49530"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2097647.159225826,
            "unit": "iter/sec",
            "range": "stddev: 6.931313802409162e-8",
            "extra": "mean: 476.72459860650156 nsec\nrounds: 198060"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 449669.0750364893,
            "unit": "iter/sec",
            "range": "stddev: 1.7604610877932993e-7",
            "extra": "mean: 2.2238576222277526 usec\nrounds: 46817"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "49699333+dependabot[bot]@users.noreply.github.com",
            "name": "dependabot[bot]",
            "username": "dependabot[bot]"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c202518c2e1df25ac755c937b9947a22f4405327",
          "message": "chore(deps): Bump pip-licenses from 5.5.5 to 6.0.2 (merges PR #242)\n\nBumps [pip-licenses](https://github.com/raimon49/pip-licenses) from 5.5.5 to 6.0.2.\n- [Release notes](https://github.com/raimon49/pip-licenses/releases)\n- [Changelog](https://github.com/poetry-in-the-code/pip-licenses/blob/master/CHANGELOG.md)\n- [Commits](https://github.com/raimon49/pip-licenses/compare/v-5.5.5...v-6.0.2)\n\n---\nupdated-dependencies:\n- dependency-name: pip-licenses\n  dependency-version: 6.0.2\n  dependency-type: direct:production\n  update-type: version-update:semver-major\n...\n\nSigned-off-by: dependabot[bot] <support@github.com>\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
          "timestamp": "2026-12-30T17:32:07Z",
          "tree_id": "bb0f0bafabd7473924c3f16516640e5c97b0d644",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/c202518c2e1df25ac755c937b9947a22f4405327"
        },
        "date": 1798651969483,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 13172377.166171255,
            "unit": "iter/sec",
            "range": "stddev: 9.562464046663797e-9",
            "extra": "mean: 75.91644145812631 nsec\nrounds: 139900"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 13719933.626735995,
            "unit": "iter/sec",
            "range": "stddev: 9.537185782277921e-9",
            "extra": "mean: 72.88664997994618 nsec\nrounds: 144426"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 10192434.332276128,
            "unit": "iter/sec",
            "range": "stddev: 1.0623457580896243e-8",
            "extra": "mean: 98.11198850046301 nsec\nrounds: 106090"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3759023.731614482,
            "unit": "iter/sec",
            "range": "stddev: 3.827978281511059e-8",
            "extra": "mean: 266.0265194895444 nsec\nrounds: 199442"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 846851.508933645,
            "unit": "iter/sec",
            "range": "stddev: 1.290061278308575e-7",
            "extra": "mean: 1.1808445630086903 usec\nrounds: 89590"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5ff83e72cc72e92961c474ef6f7f8c8936438229",
          "message": "feat: show room kinds, locks, area borders and details on the Local Map (merges PR #262, addresses #258)\n\n* feat: show room kinds, locks, area borders and details on the Local Map\n\nRooms get a thick red PK border (the item pk in the details list), an outline\nfor a note and fills for shop, healer, guild, trainer, questor, bank and safe\nrooms; the no-recall border changes from red to purple, and the current, PK,\nno-recall and note frames are drawn so none hides another. Exits show a lock\nin red, an arrowhead for a one-way exit, a thicker line between rooms visited\nin the last 3 minutes (a bounded, clock-injected history kept outside the\ndrawing model) and a dashed stub where the layout does not fit. Rooms outside\nthe current area have rounded corners. The window shows the room name, area\nand number, and hovering a room shows its details. A proxy without the new\ndata draws the map of today, except for the purple no-recall border.\n\nAddresses #258\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n* fix: draw a long compass exit on the Local Map as a stub, as the original does\n\nOnly a room exactly one cell away in the exit's direction is joined by a\nline. A compass exit whose target is further along the same direction, even\nwith only empty cells between, gets the dashed stub, in both directions of a\npair. Exits without a compass direction and a proxy without the area keys\ndraw as before. The usage page and the tests follow.\n\nAddresses #258\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n---------\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T17:09:16Z",
          "tree_id": "27c660d29883897d75695a737c5bbfb8141706c8",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/5ff83e72cc72e92961c474ef6f7f8c8936438229"
        },
        "date": 1798737000155,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 8242520.513736606,
            "unit": "iter/sec",
            "range": "stddev: 1.1160452104885983e-8",
            "extra": "mean: 121.3221123724771 nsec\nrounds: 87139"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 7553938.051881547,
            "unit": "iter/sec",
            "range": "stddev: 3.850932504390237e-8",
            "extra": "mean: 132.3812815424027 nsec\nrounds: 86708"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 5708788.324386117,
            "unit": "iter/sec",
            "range": "stddev: 1.35552433195329e-8",
            "extra": "mean: 175.1685196889014 nsec\nrounds: 58866"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2073676.6843975373,
            "unit": "iter/sec",
            "range": "stddev: 6.041110120389911e-8",
            "extra": "mean: 482.2352527392807 nsec\nrounds: 199561"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 496125.3269827674,
            "unit": "iter/sec",
            "range": "stddev: 1.5333356214584752e-7",
            "extra": "mean: 2.0156197347988534 usec\nrounds: 54072"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a9b78cd508b034a95b49fea1038a2bbd62b29c83",
          "message": "feat: click a room in the Map window to go there, and right-click for room actions (merges PR #263, addresses #157)\n\n* feat: click a room in the Map window to go there, and open a room menu\n\nA plain click on a room sends client.mapper.goto, Ctrl+click anywhere on the map\nsends stop, and a press that moves is a drag, not a click. The right-click,\nContextMenu key, Shift+F10 and a touch long press open a menu with Go here,\nWalk here, Stop, Room details and Edit note. The map is one tab stop; arrow keys\nmove a cursor between rooms and Enter goes there. A failed request shows its\nmessage in a line over the map. A view-only session keeps the bare map.\n\nMenu gains a point-anchored mode for this; its button mode is unchanged.\n\nAddresses #157\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n* feat: edit rooms and exits and run game plugin actions from the Map window menu\n\nThe room menu now offers change where an exit leads, rename a custom exit, ignore\nexit mismatches on or off, delete an exit, and delete the room after a\nconfirmation that names the room; the result names the backup the proxy made.\nDeleting an exit asks nothing, as in the original mapper menu.\n\nActions a game plugin registers come from the proxy's actions reply, with a form\nbuilt from their typed arguments (exit, int, text, bool) and filled in with the\ncurrent values. The client holds no code for any one action. A proxy that does\nnot know these requests answers unknown_request and the menu keeps only the move\nand look entries. Everything the proxy sends is shown as text.\n\ndrawLocalMap no longer reads an exit named after an Object.prototype property\n(constructor, __proto__) as a compass direction.\n\nAddresses #157\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n* fix: make the Map window actions work with the area, note and outline drawing\n\nAfter the rebase onto the room-detail drawing:\n\n- A click or right-click on a PK, no-recall or note outline now counts as one on\n  its room: each outline carries the room's uid.\n- The change-destination form starts on where the exit leads now (empty for an\n  unexplored exit), as the original's input box does.\n- A screen reader is told only the number and name of the room the keyboard\n  cursor moves to, not the whole multi-line tip.\n- The keyboard cursor's yellow outline shows on current, PK and no-recall rooms\n  instead of being overridden by their frame colour.\n- The test helpers of the menu and cursor tests carry the new required fields.\n\nAddresses #157\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n---------\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T17:36:37Z",
          "tree_id": "7d2a3e948074d7be922d8cb0aefe7302cb55cf1f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/a9b78cd508b034a95b49fea1038a2bbd62b29c83"
        },
        "date": 1798738653311,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9608121.213361885,
            "unit": "iter/sec",
            "range": "stddev: 1.0959890832098563e-8",
            "extra": "mean: 104.07862034560029 nsec\nrounds: 98184"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9781850.548397033,
            "unit": "iter/sec",
            "range": "stddev: 1.9123906375777812e-8",
            "extra": "mean: 102.23014500705816 nsec\nrounds: 100271"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7399703.723266971,
            "unit": "iter/sec",
            "range": "stddev: 1.2001019673117617e-8",
            "extra": "mean: 135.14054581073142 nsec\nrounds: 76052"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2770476.3467194536,
            "unit": "iter/sec",
            "range": "stddev: 5.451969884368829e-8",
            "extra": "mean: 360.9487592933645 nsec\nrounds: 192753"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 590874.0135565677,
            "unit": "iter/sec",
            "range": "stddev: 1.4092801483035513e-7",
            "extra": "mean: 1.692408156488108 usec\nrounds: 61448"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d9bba1951d662727f79d9af6dda0462f258cf6e3",
          "message": "fix: show the waiting note instead of null in the Local Map window when the room is unknown (merges PR #264, addresses #261)\n\n* fix: show the waiting note in the Local Map window when the room is unknown\n\nThe mapper publishes null for the local map while it does not know the\nroom. The window fell through to the data view, which printed \"null\".\nIt now shows the usual waiting note (the topic's empty hint when it has\none), in the main page and in a popped-out tab, and draws the map again\nby itself when a room is known.\n\nThe page's recent-visits history is also stopped on null, so the room\nthe character left ages like any left room instead of staying current\nwhile no room is known.\n\nAddresses #261\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n* docs: say what the Local Map window shows when the room is unknown\n\nThe page said the window could be set to hide when empty. The Local Map\nhas never offered that option; it shows the waiting note.\n\nAddresses #261\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n---------\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T21:33:28Z",
          "tree_id": "81db19aa0dd07659da807a75e99e70e45990d88f",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/d9bba1951d662727f79d9af6dda0462f258cf6e3"
        },
        "date": 1798752864770,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 12475391.234577684,
            "unit": "iter/sec",
            "range": "stddev: 8.937818313223366e-9",
            "extra": "mean: 80.1578067730917 nsec\nrounds: 130634"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 12730231.689958692,
            "unit": "iter/sec",
            "range": "stddev: 8.631922135567146e-9",
            "extra": "mean: 78.55316575178884 nsec\nrounds: 133905"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 9027413.248454276,
            "unit": "iter/sec",
            "range": "stddev: 1.048873378279667e-8",
            "extra": "mean: 110.77370365992999 nsec\nrounds: 93197"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 3478898.028927598,
            "unit": "iter/sec",
            "range": "stddev: 3.866927497492995e-8",
            "extra": "mean: 287.44734444207296 nsec\nrounds: 194251"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 772526.6917722081,
            "unit": "iter/sec",
            "range": "stddev: 1.364137877540519e-7",
            "extra": "mean: 1.2944536553241401 usec\nrounds: 83522"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c77a7b7fa6a44de783c6cd743a46f01016d0e445",
          "message": "feat: zoom, drag and re-centre the Local Map window (merges PR #265, addresses #257)\n\n* feat: zoom, drag and re-centre the Local Map window\n\nThe Local Map window zooms with the mouse wheel, the Zoom in and Zoom out\nbuttons, Page Up and Page Down, and a two-finger pinch. It moves by dragging\nwith the left button or one finger, or with Shift and an arrow key, and at\nleast one room always stays in view. A drag is not a click. Center Map is a\nbutton when the map has moved and the only entry of the menu a right-click on\nthe empty map opens. The map glides back to the character, or jumps with\nreduced motion, when this window starts a run that the proxy accepts, when the\narea changes and when no room is in view. The zoom is kept over a reload and in\nlayouts; the position is not. View-only sessions, and a popped-out window, zoom\nand drag too. The pan and zoom arithmetic is a pure module, and a pan or wheel\nstep changes only the viewBox.\n\nRuns the window cannot see (typed commands, other clients, plugins) do not\nglide yet; Center Map brings the map back for them. The usage page says so.\n\nAddresses #257\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n* feat: zoom the Local Map by a notch of the wheel and show the zoom buttons on hover\n\nA trackpad or a fine wheel sends many small wheel events for one swipe, and each\none zoomed a full step, so one swipe went from the default zoom to a limit. A\nnotch of an ordinary wheel is still exactly one step in pixel, line and page\nmode, and small pixel deltas add up to a step per 50 pixels. A change of\ndirection or a pause drops the remainder.\n\nThe Zoom in and Zoom out buttons show while the pointer is over the map or the\nfocus is in it, and always on a screen with no hover. While they are not shown\nthey stay reachable by Tab and a screen reader, take no click and cover no room.\nCenter Map stays visible whenever the map is moved.\n\nAddresses #257\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\n---------\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T00:30:25Z",
          "tree_id": "e3893040b8a68df24159afe7798f4b7bbffd4b6d",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/c77a7b7fa6a44de783c6cd743a46f01016d0e445"
        },
        "date": 1798763463609,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9805032.33869655,
            "unit": "iter/sec",
            "range": "stddev: 2.2863921333339146e-8",
            "extra": "mean: 101.98844485738194 nsec\nrounds: 101174"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 10301657.267084658,
            "unit": "iter/sec",
            "range": "stddev: 3.4750492552828495e-8",
            "extra": "mean: 97.0717598220968 nsec\nrounds: 113341"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7939245.132777761,
            "unit": "iter/sec",
            "range": "stddev: 2.1287725846982906e-8",
            "extra": "mean: 125.95655925415704 nsec\nrounds: 83851"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2921735.1695988444,
            "unit": "iter/sec",
            "range": "stddev: 4.3570938960043614e-8",
            "extra": "mean: 342.26236874757564 nsec\nrounds: 190187"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 589765.309941875,
            "unit": "iter/sec",
            "range": "stddev: 2.7865878049499044e-7",
            "extra": "mean: 1.6955897255105696 usec\nrounds: 62407"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "6662995+endavis@users.noreply.github.com",
            "name": "Eric Davis",
            "username": "endavis"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "614000f0b7e3838638918761960e6749c9f7fd6a",
          "message": "feat: bring the Local Map back when a run starts from anywhere (merges PR #266, addresses #257)\n\nThe Local Map window followed only runs it started itself. It now\nfollows the core topic client.mapper.run as well, so a typed mapper\ncommand, another client, a plugin or the game's own run brings a moved\nmap back to the character. It works docked, popped out and in a\nview-only session, and only while a Local Map window is open.\n\nA snapshot only remembers the run id; an update with a new id glides.\nA proxy that does not list the topic is never asked for it, and the\nglide after an accepted click, Go here or Walk here stays. A second\nglide request while one is under way does nothing, so the two do not\nfight. The run topic is left out of the list of data windows.\n\nAddresses #257\n\n\nClaude-Session: https://claude.ai/code/session_01NXu1sf2ohc5LRQxtkWRPke\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T12:37:52Z",
          "tree_id": "6a21f98a706a05fb820c75207a300e6ba9f0c476",
          "url": "https://github.com/endavis/bastproxy-webclient/commit/614000f0b7e3838638918761960e6749c9f7fd6a"
        },
        "date": 1798807110140,
        "tool": "pytest",
        "benches": [
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_default",
            "value": 9755137.688057946,
            "unit": "iter/sec",
            "range": "stddev: 9.131247288371321e-9",
            "extra": "mean: 102.51008565713849 nsec\nrounds: 98766"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_with_name",
            "value": 9926568.895559905,
            "unit": "iter/sec",
            "range": "stddev: 1.0225655332143652e-8",
            "extra": "mean: 100.73974305938623 nsec\nrounds: 100101"
          },
          {
            "name": "tests/benchmarks/test_bench_core.py::test_bench_greet_long_name",
            "value": 7731597.740738948,
            "unit": "iter/sec",
            "range": "stddev: 1.5988963498429004e-8",
            "extra": "mean: 129.33937247289137 nsec\nrounds: 79885"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_get_logger",
            "value": 2903517.8070463724,
            "unit": "iter/sec",
            "range": "stddev: 7.141922525777886e-8",
            "extra": "mean: 344.40980440111656 nsec\nrounds: 197317"
          },
          {
            "name": "tests/benchmarks/test_bench_logging.py::test_bench_setup_logging",
            "value": 583944.7963296088,
            "unit": "iter/sec",
            "range": "stddev: 1.3293720364356297e-7",
            "extra": "mean: 1.7124906434401173 usec\nrounds: 60332"
          }
        ]
      }
    ]
  }
}