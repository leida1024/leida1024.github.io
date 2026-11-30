---
title: Make an iPad ask whether to trust a computer again
description: Reset Location & Privacy to bring back the wired trust prompt after choosing Don't Trust.
template: blog-post.html
translation_of: apple/ipad-reset-trust/
published_at: 2023-08-19T19:57:59+08:00
topic: Devices
---

If you selected **Don't Trust**, resetting Location & Privacy can bring back the **Trust This Computer?** prompt. In the original test it returned for a wired screen-mirroring app. The file-transfer prompt still did not appear.

## Find the reset option

In the iPadOS version tested in 2023, the path was:

**Settings → General → Transfer or Reset iPad → Reset → Reset Location & Privacy**

Look for **Reset Location & Privacy** inside the **Reset** submenu. After the reset, reconnect the iPad and open the wired screen-mirroring app.

## Check other causes if the prompt is still missing

The reset affects all apps' location and privacy permissions, so some apps will ask for access again. Also check that the cable carries data, try another USB port, verify the Apple drivers or services on the computer, and unlock the iPad.

[Original issue](https://github.com/junxian-li-hpc/myIssues/issues/2)
