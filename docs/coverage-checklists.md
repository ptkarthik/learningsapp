# Coverage checklists (QA perspective, depth pass)

Goal: every technology covers *everything a working QA/SDET actually does with it*, not only the basics.
Each deep-dive session: (1) read the existing lessons for its technologies, (2) tick off what this checklist
already has, (3) write new lessons (or `advanced:` levels) for what is missing. Every item needs a runnable example
against the practice systems, a "when a tester uses this" note, and the common failure/exception it causes.
Follow `docs/lesson-authoring-guide.md` (format, verification, no copying, rules for parallel sessions).

Suggested lesson shape for "reference" lessons: a table of every API/command (name, what it does, Java + Python or
TS example, typical QA use), then worked recipes, then exercises. Split large areas into several lessons
(target 45–75 minutes each).

## Selenium WebDriver (Java primary, Python alongside)
- Browser & navigation: get/navigate.to, back, forward, refresh, getTitle, getCurrentUrl, getPageSource, close vs quit
- Window: maximize, minimize, fullscreen, setSize/getSize, setPosition, new tab/window (switchTo().newWindow), switching by handle/title, closing child windows
- Element state & properties: getText, getAttribute vs getDomProperty vs getDomAttribute, getCssValue, getRect/size/location, isDisplayed/isEnabled/isSelected, getTagName, getAccessibleName, getAriaRole, element screenshot
- Element actions: click, sendKeys (incl. Keys chords: CTRL+A, copy/paste, TAB, ENTER), clear (and when clear fails), submit
- Select class: selectByVisibleText/Value/Index, deselect*, getOptions, getFirstSelectedOption, getAllSelectedOptions, isMultiple; custom (non-select) dropdowns; auto-suggest/autocomplete
- Actions API: moveToElement (hover menus), clickAndHold/release, dragAndDrop, dragAndDropBy (sliders), doubleClick, contextClick, keyDown/keyUp, scrollToElement, scrollByAmount, scrollFromOrigin, pause, perform; wheel and pen input
- Checkboxes and radio buttons; date pickers (typing vs calendar widget); sliders; tooltips
- Frames: by index/name/element, nested frames, parentFrame, defaultContent
- Alerts: accept, dismiss, getText, sendKeys to prompt; alertIsPresent wait; unexpected alert behaviour
- Waits: implicit vs explicit vs FluentWait; all useful ExpectedConditions; custom conditions; page load timeout, script timeout; StaleElementReference handling
- Locators: id, name, className, tagName, linkText, partialLinkText, CSS (all combinators, attribute operators, nth-child), XPath (axes, contains, text(), normalize-space, following-sibling, ancestor), relative locators (above/below/near/toLeftOf), shadow DOM
- JavaScriptExecutor: scroll, click hidden/covered elements (and why it hides real bugs), set value, read localStorage/sessionStorage, executeAsyncScript
- Cookies: add, get, getCookieNamed, delete, deleteAll; logging in by cookie
- Files: upload (sendKeys to input[type=file], LocalFileDetector on Grid), download (browser prefs, download folder, wait for file)
- Screenshots: full page (Firefox), viewport, element; on failure
- Browser options/capabilities: headless, window size, incognito, disable notifications, accept insecure certs, page load strategy (normal/eager/none), proxy, user agent, Chrome/Edge/Firefox/Safari differences; Selenium Manager
- BiDi/CDP: console logs, JS errors, network interception/basic auth, geolocation, emulate device
- Web tables (read rows/cells, sort check, pagination), broken links/images check, infinite scroll, lazy load, dynamic IDs
- Exceptions catalogue: NoSuchElement, ElementNotInteractable, ElementClickIntercepted, StaleElementReference, Timeout, NoSuchFrame, NoAlertPresent, UnhandledAlert, InvalidSelector, SessionNotCreated — cause and fix for each
- Grid 4 (standalone, hub/node, Docker), parallel execution (TestNG/JUnit/pytest-xdist), cross-browser runs

## Playwright (TypeScript primary, Java/Python notes)
- Every locator (getByRole/Text/Label/Placeholder/AltText/Title/TestId, css, xpath, filter, has/hasText, nth, first/last, and/or, chaining, frameLocator)
- Every action: click (options: button, modifiers, position, force, trial), dblclick, fill, pressSequentially, press, check/uncheck/setChecked, selectOption (value/label/index/multiple), hover, dragTo, mouse API, keyboard API, focus, blur, setInputFiles (single/multiple/clear/buffer), scrollIntoViewIfNeeded, dispatchEvent, tap
- Every web-first assertion (toBeVisible/Hidden/Enabled/Disabled/Checked/Editable/Focused/Empty/Attached/InViewport, toHaveText/ContainText/Value/Values/Attribute/Class/CSS/Count/Id/JSProperty/AccessibleName/Role/Screenshot/Title/URL), soft assertions, expect.poll, toPass, custom matchers
- Dialogs, downloads, new pages/popups, multiple contexts, iframes, shadow DOM, file chooser
- Network: route (fulfill/abort/continue/modify), waitForResponse/Request, HAR record/replay, request fixture
- Browser features: geolocation, permissions, timezone/locale, color scheme, device emulation, offline, clock API, video, trace, screenshots
- Config: every important playwright.config option, fixtures (custom, worker-scoped, auto), test.describe modes (serial/parallel), annotations (skip/fixme/fail/slow), tags & grep, retries, timeouts at each level, global setup/teardown, projects & dependencies, sharding, reporters (all built-in + Allure), UI mode, codegen
- Component testing (experimental) and API testing recap

## API testing (Rest Assured, requests, Postman/Newman, Playwright request)
- All HTTP methods incl. PATCH, HEAD, OPTIONS; idempotency; every status class with what to assert
- Request parts: path/query/form params, headers, cookies, body (JSON string, POJO, Map), multipart file upload, file download & checksum, redirects, timeouts, SSL/relaxed HTTPS, proxies
- Auth: basic, digest, bearer/JWT, API key (header/query), OAuth 2.0 (client credentials, auth code + PKCE concept), session cookies, refresh tokens
- Response: status, headers, cookies, time, JSONPath/GPath (find, findAll, collect, max, sum), XMLPath, deserialization, extract().path, schema validation, Hamcrest matchers
- Rest Assured: RequestSpecBuilder/ResponseSpecBuilder, filters (logging, custom, Allure), config (object mapper, encoder), logging options, reusable clients
- Postman: collections, environments & variables (all scopes), pre-request & test scripts (pm.* API), chaining, data-driven runs (CSV/JSON), Collection Runner, Newman CLI with reporters, mock servers, monitors
- GraphQL testing (queries, mutations, variables, errors), SOAP/XML basics, WebSockets basics
- Mocking & contracts: WireMock (stubs, verification, fault injection), Pact consumer/provider contract testing
- Negative & edge catalogue: missing/extra fields, wrong types, boundary values, large payloads, unicode, rate limits (429), concurrency (lost updates), pagination, sorting, filtering

## Java test stack (TestNG, JUnit 6, Maven, Cucumber)
- TestNG: every annotation and attribute (priority, dependsOn*, groups, enabled, invocationCount, threadPoolSize, timeOut, expectedExceptions, alwaysRun), testng.xml (suites, tests, groups include/exclude, parameters, packages, parallel modes, thread-count, preserve-order), DataProvider (parallel, indices, from Excel/CSV/JSON), Factory, listeners (ITestListener, ISuiteListener, IRetryAnalyzer, IAnnotationTransformer, IReporter), SoftAssert, Reporter.log
- JUnit 6: all annotations, lifecycle, assumptions, all parameter sources, dynamic tests, test templates, every extension point, parallel config, tags & filtering, suites, timeouts, temp dirs
- Maven: lifecycle phases, scopes, profiles, properties & -D, Surefire vs Failsafe, including/excluding tests, rerun failing tests, dependency tree & conflicts, BOMs, multi-module, settings.xml & mirrors, wrapper
- Cucumber: Gherkin keywords (Rule, Background, Scenario Outline, Examples), data tables (all conversions), doc strings, parameter types (built-in and custom), hooks (Before/After/BeforeStep/AfterStep with order and tags), tag expressions, dependency injection (PicoContainer, Spring), parallel runs, reports, dry run, rerun failed
- Excel/CSV/JSON data-driven testing (Apache POI, OpenCSV, Jackson); logging (Log4j2/Logback); config management (properties, env, profiles)

## DevOps & tools
- Git: every command a tester uses daily and in trouble (clone, branch, switch, add -p, commit --amend, stash, merge vs rebase, conflict resolution, cherry-pick, revert vs reset, reflog, bisect to find the breaking commit, tags, .gitignore, pull requests & code review)
- Docker: images vs containers, every common command (run options -d -p -v -e --rm --name --network, exec, logs, ps, stop, rm, prune, build, tag, push), Dockerfile instructions, compose (services, depends_on + healthcheck, volumes, env files, profiles, scaling), networks, Selenium/Playwright in Docker, debugging a failing container
- Jenkins: freestyle vs pipeline, declarative syntax (agent, stages, parallel, matrix, when, post, options, parameters, triggers, credentials, tools), shared libraries basics, plugins testers need (JUnit, HTML Publisher, Allure), scheduled runs, multibranch
- GitHub Actions: triggers (push, pull_request, schedule, workflow_dispatch inputs), jobs/needs, matrix, services, caching, artifacts, secrets & environments, reusable workflows, concurrency, test reports on PRs
- SQL: SELECT/WHERE/ORDER/LIMIT, all joins incl. self & anti joins, GROUP BY/HAVING, subqueries, CTEs, window functions, INSERT/UPDATE/DELETE, constraints, indexes, transactions & isolation, NULL handling, data validation queries testers use (duplicates, orphans, reconciliation)
- JMeter: every main element (thread groups incl. arrival/concurrency, samplers, config elements: CSV Data Set, HTTP Header/Cookie Manager, User Defined Variables; extractors: JSON/Regex/Boundary; assertions; timers; logic controllers: If/Loop/While/Transaction/Once Only/Throughput; listeners; JSR223/Groovy), correlation, parameterisation, distributed runs, HTML dashboard
- k6: all executors, checks/thresholds/tags/groups, scenarios, data parameterisation (SharedArray), auth & correlation, browser module, outputs (JSON/CSV/Prometheus/Grafana)
