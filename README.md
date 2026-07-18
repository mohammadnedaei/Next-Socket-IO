# Real-time Trading Table — Next.js + Socket.IO

یک جدول real time برای نمایش **trades / orders / prices** یک کارگزاری بورس.
معماری به‌صورت monorepo با یک socket server مستقل و یک اپ Next.js است.

## Run

پیش‌نیاز: Node ≥ ۲۰ و npm.

```bash
npm install
npm run dev            # server روی :4000 و web روی :3000 با هم
```

- web: <http://localhost:3000>
- server + simulator control panel: <http://localhost:4000>

اجرای جداگانه: `npm run dev:server` · `npm run dev:web`.
به‌صورت پیش‌فرض همه‌ی حالت‌های simulator خاموش‌اند؛ برای دیدن داده‌ی زنده در control panel آن‌ها را روشن کنید.

## Structure

| package | نقش |
|---|---|
| `packages/contract` | typeها و قرارداد رویدادهای socket؛ single source of truth مشترک بین server و client |
| `apps/server` | socket server (Express + Socket.IO) + شبیه‌ساز داده + control panel |
| `apps/web` | اپ Next.js (App Router) برای نمایش |

## Data flow

client به یک channel **subscribe** می‌کند → server کل ردیف‌ها را یک‌بار به‌صورت **snapshot** در ack برمی‌گرداند → بعد از آن فقط **patch**های کوچک و batch‌شده می‌فرستد (`upserts` + `removed`).
هر client فقط در **room** همان channel است، پس صرفاً داده‌ی تب فعال را می‌گیرد.
رویدادهای connect / disconnect / subscribe / unsubscribe هم در ترمینال log می‌شوند و هم به‌صورت event `control:activity` به control panel فرستاده می‌شوند تا زنده نمایش داده شوند.

## Features

- **reconnect** خودکار + نمایش connection status (connected / connecting / reconnecting / disconnected).
- **subscribe/unsubscribe** فقط روی channel فعال؛ داده‌ی هر تب حفظ می‌شود و هنگام بازگشت فقط update می‌شود.
- **TanStack Table**: sort (ماندگار per-tab، با استریم داده reset نمی‌شود)، filter (range و enum)، search با debounce.
- **virtualization** برای حجم بالای ردیف‌ها.
- **highlight** تغییرات: cell سبز/قرمز؛ اگر بیش از ۲ ستونِ هم‌جهت تغییر کنند کل row سبز/قرمز، در حالت ناهم‌جهت فقط cellها.
- **throttle/batch** با `requestAnimationFrame`: صدها پیام در ثانیه به ~۶۰ render تبدیل می‌شود.
- افزودن record از سمت کاربر با ack.
- **simulator control panel**: روشن/خاموش + سرعت add / remove / update برای هر channel.

## Design patterns

| pattern | محل | علت |
|---|---|---|
| **Dependency Injection** | `new Simulator(dataset, emit)` | جدا کردن engine از data و از socket؛ قابل‌تست و قابل‌تعویض |
| **Observer** | `simulator.onChange(listener)` | اطلاع تغییر config بدون وابستگی به گیرنده |
| **Publish/Subscribe (rooms)** | server: `io.to(channel).emit(...)` | broadcast بدون نگه‌داشتن لیست client‌ها |
| **Strategy / dispatch** | `dataset.bump(channel)`، `simulator.run(action)` | انتخاب رفتار بر اساس channel/action به‌جای if بزرگ |
| **Factory** | `newTrade`، `seedPrice`، `createChannelStore` | ساخت یک‌جای object معتبر |
| **Repository + Facade** | `Dataset` | داده‌ی in-memory پشت یک API ساده |
| **Singleton (HMR-safe)** | `getFeed()` روی `globalThis` | فقط یک socket connection در کل اپ |
| **Facade** | `FeedManager` | مخفی‌کردن socket + store + batching + Suspense پشت یک API |
| **Module pattern (closure)** | `createChannelStore` | state خصوصی (`byId` / `rev` / `seq`) |
| **Observer (external store)** | zustand + `useSyncExternalStore` + selector | update دقیق و ضدِ rerender |
| **State machine** | connection status | مجموعه‌ی محدود و روشن از stateها |
| **Provider (Context)** | `SocketProvider` / `SortProvider` | اشتراک state بدون prop-drilling |
| **Resource for Suspense** | deferred promise هر channel | گره‌زدنِ «رسیدن اولین snapshot» به `Suspense` + `use()` |
| **Guard / validation at boundary** | `clampActionConfig`، `isChannel`، `addRecord` | اعتبارسنجی ورودی دقیقاً روی مرز socket |
| **Batching / throttle (rAF)** | `feed.ts` → `onPatch` بافر می‌کند، `flush` با `requestAnimationFrame` | هر پیامِ socket به‌جای یک setState، در یک buffer (Map برای upsert، Set برای remove) جمع می‌شود و فقط **یک‌بار در هر animation frame** (~۶۰ بار در ثانیه) روی store اعمال می‌گردد. رگبارِ صدها پیام به یک commit در هر frame تبدیل می‌شود و چون در buffer «آخرین مقدارِ هر row برنده است»، پیام‌های میانی حذف می‌شوند → نرخ network از نرخ render جدا می‌شود و UI قفل نمی‌کند |
| **Virtualization** | `data-table.tsx` → `useVirtualizer` | فقط ردیف‌های داخل viewport در DOM ساخته می‌شوند (به‌علاوه‌ی چند ردیفِ overscan)؛ ردیف‌های بیرونِ دید اصلاً DOM node ندارند. با ۵٬۰۰۰ ردیف هم فقط ~۲۰ ردیف در DOM است، پس حجم DOM ثابت و scroll/render سبک می‌ماند |
| **Debounce** | `useDebouncedValue` روی input جست‌وجو | مقدار search با ۲۵۰ms تأخیر اعمال می‌شود تا filter روی هر کیبورد اجرا نشود |

## Performance

مجموعه‌ی تکنیک‌ها به تفکیک لایه:

**Network**
- تنها **یک socket instance** در کل اپ (singleton روی `globalThis`)؛ بدون connection churn هنگام HMR یا جابه‌جایی تب.
- فقط channel تب فعال subscribe است؛ بقیه unsubscribe می‌شوند → server فقط داده‌ی لازم را push می‌کند.
- server هر tick را به‌صورت **یک patch دسته‌ای** (چند row در یک پیام) و فقط به **room** مربوطه می‌فرستد، نه پیام‌به‌پیام و نه به همه.
- داده‌ی هر تب حفظ می‌شود؛ بازگشت به تب **بدون refetch و بدون skeleton** است و فقط با یک snapshot تازه update می‌شود.

**State / batching**
- store **خارج از React** (zustand vanilla + `useSyncExternalStore`) با **selector**؛ هر component فقط به همان slice که می‌خواند وابسته است.
- **rAF batching**: پیام‌های ورودی در یک buffer جمع و یک‌بار در هر frame (~۶۰fps) اعمال می‌شوند؛ merge با «آخرین مقدارِ هر row».
- **debounce** روی جست‌وجو تا filter پرهزینه روی هر کیبورد اجرا نشود.

**Render (anti-rerender)**
- در هر patch **فقط ردیف‌های تغییرکرده object تازه می‌گیرند**؛ ردیف‌های بدون تغییر identity شیء خود را حفظ می‌کنند.
- هر row با `React.memo` و comparator سفارشی (`prev.original === next.original`) → فقط ردیف‌هایی که واقعاً عوض شده‌اند دوباره render می‌شوند.
- **sort** به‌صورت controlled در Context نگه‌داری می‌شود؛ با استریم داده reset نمی‌شود و sorted row model memoize شده.
- **highlight سلول** با toggle مستقیم className روی DOM (imperative) انجام می‌شود، نه state React → انیمیشن flash باعث rerender کل جدول نمی‌شود.

**DOM**
- **virtualization**: فقط ردیف‌های visible در DOM؛ حجم DOM ثابت.
- ستون‌ها با CSS grid و ردیف‌ها با `transform: translateY` جای‌گذاری می‌شوند تا reflow سنگین رخ ندهد.

**Boot**
- کل UI سوکتی با dynamic import و **`ssr: false`** فقط در مرورگر render می‌شود → بدون کارِ اضافه‌ی SSR و بدون hydration mismatch.
- **Suspense**: نخستین snapshot هر channel با skeleton پوشش داده می‌شود تا shell سریع بیاید.

## Stack

Next.js 16 · React 19 · Socket.IO 4 · TanStack Table + Virtual · Zustand 5 · Tailwind 4 + shadcn · TypeScript · tsx.
