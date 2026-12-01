# File Download

Add **File Download** from the **Nonvisual** palette. Select it in the Designer
tray to configure its **Interact** events. Start a transfer from a button
handler by passing the URL to `Download()`.

```ts
try {
  await FileDownload1.Download('https://files.example.com/monthly-report.pdf');
} catch (error) {
  Message(error instanceof Error ? error.message : String(error));
}
```

The optional second argument suggests a file name. Without it, the component
uses the name from the response's `Content-Disposition` header, the final URL's
last path segment, or `download`. Relative URLs resolve against the application's
base URL. The component also accepts Blob and data URLs.

## Show progress in another component

Double-click **OnPercentChange** in **Interact**. With a **Progress Bar** named
`ProgressBar1` using its default 0–100 range, put this in the generated handler.

```ts
const percent: number = event.detail;
ProgressBar1.value = percent;
```

| Event               | `event.detail`                                                  |
| ------------------- | --------------------------------------------------------------- |
| **OnStart**         | The resolved URL as a string                                    |
| **OnPercentChange** | The current numeric percentage from 0 to 100                    |
| **OnFinished**      | A result with the suggested `fileName` and the received `bytes` |

Each transfer reports 0 when it starts. Intermediate values reflect browser
progress measurements when the browser knows the total length. With an unknown
length, the next value is 100 after the file is received. The latest value is
also available as `FileDownload1.percent`, and `FileDownload1.downloading`
indicates an active transfer.

`OnFinished` fires after the browser receives the file and the component asks
it to save the file. The browser controls the save location and any prompt.
Network failures and HTTP errors reject the promise. Each instance handles
one transfer at a time, and closing its page or reusable placement aborts an
active transfer.

A different origin must authorize the application through CORS. To read a
name from a cross-origin response, the server must expose `Content-Disposition`
through `Access-Control-Expose-Headers`. [XMLHttpRequest progress](https://xhr.spec.whatwg.org/#interface-progressevent)
