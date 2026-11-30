---
title: Switch Java versions with update-alternatives
description: Select the default Java runtime on Ubuntu and verify which compiler your shell uses.
template: blog-post.html
translation_of: linux/java-alternatives/
published_at: 2023-09-04T22:35:05+08:00
topic: Linux
---

When Ubuntu has multiple JREs or JDKs registered with the alternatives system, choose the default `java` interactively:

```bash
sudo update-alternatives --config java
```

## Check the selected version

Choose a number from the list and verify the result:

```bash
java -version
readlink -f "$(command -v java)"
```

If your compiler needs to match the runtime, select and verify `javac` separately:

```bash
sudo update-alternatives --config javac
javac -version
```

## If your project still uses another JDK

The alternatives system changes only the executables it manages. Check the project's `JAVA_HOME`, Gradle toolchain, IDE settings, and any overrides in the current shell.

[Original issue](https://github.com/junxian-li-hpc/myIssues/issues/9)
