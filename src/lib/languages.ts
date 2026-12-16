export type LanguageKey = "c" | "cpp" | "java" | "python" | "csharp";

export interface LanguageConfig {
  key: LanguageKey;
  /** OnlineCompiler.io compiler identifier */
  compiler: string;
  name: string;
  shortName: string;
  runtimeLabel: string;
  monacoId: string;
  filename: string;
  extension: string;
  boilerplate: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageConfig[] = [
  {
    key: "c",
    compiler: "gcc-15",
    name: "C (GCC)",
    shortName: "C",
    runtimeLabel: "GCC 15",
    monacoId: "c",
    filename: "main.c",
    extension: ".c",
    boilerplate: `#include <stdio.h>
#include <string.h>

int main(void) {
    char name[128] = "World";
    char buffer[128];

    if (fgets(buffer, sizeof(buffer), stdin) != NULL) {
        size_t len = strcspn(buffer, "\\r\\n");
        buffer[len] = '\\0';
        if (len > 0) {
            snprintf(name, sizeof(name), "%s", buffer);
        }
    }

    printf("Hello, %s! (from C)\\n", name);
    printf("Sum of 1..5 = %d\\n", 1 + 2 + 3 + 4 + 5);
    return 0;
}
`,
  },
  {
    key: "cpp",
    compiler: "g++-15",
    name: "C++ (G++)",
    shortName: "C++",
    runtimeLabel: "G++ 15",
    monacoId: "cpp",
    filename: "main.cpp",
    extension: ".cpp",
    boilerplate: `#include <iostream>
#include <numeric>
#include <string>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    std::string name;
    if (std::getline(std::cin, name)) {
        if (!name.empty() && name.back() == '\\r') {
            name.pop_back();
        }
    }

    if (name.find_first_not_of(" \\t\\r\\n") == std::string::npos) {
        name = "World";
    }

    std::vector<int> nums = {1, 2, 3, 4, 5};
    int total = std::accumulate(nums.begin(), nums.end(), 0);

    std::cout << "Hello, " << name << "! (from C++)\\n";
    std::cout << "Sum of 1..5 = " << total << "\\n";
    return 0;
}
`,
  },
  {
    key: "java",
    compiler: "openjdk-25",
    name: "Java (OpenJDK)",
    shortName: "Java",
    runtimeLabel: "OpenJDK 25",
    monacoId: "java",
    filename: "Main.java",
    extension: ".java",
    boilerplate: `import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(System.in));
        String line = reader.readLine();
        String name = (line != null && !line.trim().isEmpty()) ? line.trim() : "World";

        int sum = 0;
        for (int i = 1; i <= 5; i++) {
            sum += i;
        }

        System.out.println("Hello, " + name + "! (from Java)");
        System.out.println("Sum of 1..5 = " + sum);
    }
}
`,
  },
  {
    key: "python",
    compiler: "python-3.14",
    name: "Python 3",
    shortName: "Python",
    runtimeLabel: "Python 3.14",
    monacoId: "python",
    filename: "main.py",
    extension: ".py",
    boilerplate: `import sys


def main() -> None:
    raw = sys.stdin.readline().strip()
    name = raw if raw else "World"

    total = sum(range(1, 6))
    print(f"Hello, {name}! (from Python)")
    print(f"Sum of 1..5 = {total}")


if __name__ == "__main__":
    main()
`,
  },
  {
    key: "csharp",
    compiler: "dotnet-csharp-10",
    name: "C# (.NET)",
    shortName: "C#",
    runtimeLabel: ".NET 10",
    monacoId: "csharp",
    filename: "Program.cs",
    extension: ".cs",
    boilerplate: `using System;

public class Program
{
    public static void Main(string[] args)
    {
        string line = Console.ReadLine();
        string name = string.IsNullOrWhiteSpace(line) ? "World" : line.Trim();

        int sum = 0;
        for (int i = 1; i <= 5; i++)
        {
            sum += i;
        }

        Console.WriteLine("Hello, " + name + "! (from C#)");
        Console.WriteLine("Sum of 1..5 = " + sum);
    }
}
`,
  },
] as const;

export const DEFAULT_LANGUAGE: LanguageConfig = SUPPORTED_LANGUAGES[0];

const LANGUAGE_BY_COMPILER = new Map<string, LanguageConfig>(
  SUPPORTED_LANGUAGES.map((lang) => [lang.compiler, lang]),
);

const LANGUAGE_BY_KEY = new Map<string, LanguageConfig>(
  SUPPORTED_LANGUAGES.map((lang) => [lang.key, lang]),
);

export function getLanguageByCompiler(
  compiler: string,
): LanguageConfig | undefined {
  return LANGUAGE_BY_COMPILER.get(compiler);
}

export function getLanguageByKey(key: string): LanguageConfig | undefined {
  return LANGUAGE_BY_KEY.get(key);
}

export function isSupportedCompiler(compiler: string): boolean {
  return LANGUAGE_BY_COMPILER.has(compiler);
}
