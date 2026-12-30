# fzf MCP Server

[![NPM](https://img.shields.io/npm/v/@danielsimonjr/fzf-mcp.svg)](https://www.npmjs.com/package/@danielsimonjr/fzf-mcp)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-1.0-purple.svg)](https://modelcontextprotocol.io)

Model Context Protocol (MCP) server for [fzf](https://github.com/junegunn/fzf), the command-line fuzzy finder. Enables fuzzy file searching, list filtering, and content searching through MCP.

## Features

- 🎁 **Self-Contained**: fzf binary automatically downloaded and bundled during installation - **no manual setup required!**

- **Fuzzy File Search**: Search for files recursively using fzf's fuzzy matching
- **List Filtering**: Filter any list of items with fuzzy matching
- **Content Search**: Search within file contents using fuzzy matching
- **Fast & Efficient**: Leverages fzf's blazing-fast fuzzy finder
- **Auto-Install**: fzf binary downloads automatically on `npm install`
- **Cross-Platform**: Works on Windows, macOS, and Linux

## Prerequisites

**None!** fzf binary is automatically downloaded and bundled during `npm install`. The package is completely self-contained.

## Installation

### Using NPX (Recommended)
No installation required:
```bash
npx @danielsimonjr/fzf-mcp
```

### Global Installation
```bash
npm install -g @danielsimonjr/fzf-mcp
# or
bun add -g @danielsimonjr/fzf-mcp
```

### From Source
```bash
git clone https://github.com/danielsimonjr/fzf-mcp.git
cd fzf-mcp
bun install
bun run build     # the server is TypeScript; it compiles to dist/
bun run bundle    # regenerate the committed plugin/bundle/index.cjs the plugin runs
```

Bun is the development toolchain; Node is the runtime the server ships on. The fzf
binary is fetched by `postinstall`, which SKIPS in a source checkout until `dist/`
exists -- build first, and it is fetched on the next install.

## Configuration

### Claude Desktop

Add to your `claude_desktop_config.json`:

#### Using NPX
```json
{
  "mcpServers": {
    "fzf": {
      "command": "npx",
      "args": ["-y", "@danielsimonjr/fzf-mcp"]
    }
  }
}
```

#### Using Global Install
```json
{
  "mcpServers": {
    "fzf": {
      "command": "fzf-mcp"
    }
  }
}
```

#### Custom fzf Path
If fzf is not in your PATH, set the `FZF_PATH` environment variable:

```json
{
  "mcpServers": {
    "fzf": {
      "command": "npx",
      "args": ["-y", "@danielsimonjr/fzf-mcp"],
      "env": {
        "FZF_PATH": "C:\\path\\to\\fzf.exe"
      }
    }
  }
}
```

### VS Code

Add to `.vscode/mcp.json`:

```json
{
  "servers": {
    "fzf": {
      "command": "npx",
      "args": ["-y", "@danielsimonjr/fzf-mcp"]
    }
  }
}
```

## Available Tools

### 1. `fuzzy_search_files`

Search for files using fzf's fuzzy matching.

**Parameters:**
- `query` (required): Fuzzy search query (e.g., "readme", "index.js")
- `directory` (optional): Starting directory (default: current directory)
- `maxResults` (optional): Maximum number of results (default: 50)
- `caseSensitive` (optional): Enable case-sensitive matching (default: false)
- `exact` (optional): Enable exact matching instead of fuzzy (default: false)

**Example:**
```json
{
  "query": "readme",
  "directory": "C:\\projects",
  "maxResults": 10
}
```

### 2. `fuzzy_filter`

Filter a list of items using fzf's fuzzy matching algorithm.

**Parameters:**
- `items` (required): Array of strings to filter
- `query` (required): Fuzzy search query
- `maxResults` (optional): Maximum number of results (default: 50)
- `caseSensitive` (optional): Enable case-sensitive matching (default: false)
- `exact` (optional): Enable exact matching (default: false)

**Example:**
```json
{
  "items": ["apple", "banana", "orange", "grape", "pineapple"],
  "query": "app",
  "maxResults": 5
}
```

### 3. `fuzzy_search_content`

Search within file contents using fuzzy matching.

**Parameters:**
- `query` (required): Content search query
- `directory` (optional): Directory to search (default: current directory)
- `filePattern` (optional): File pattern to search (default: "*")
- `maxResults` (optional): Maximum number of results (default: 50)
- `caseSensitive` (optional): Enable case-sensitive matching (default: false)

**Example:**
```json
{
  "query": "function",
  "directory": "C:\\projects\\myapp",
  "filePattern": "*.js",
  "maxResults": 20
}
```

## Companion skill

This plugin ships a companion skill, `fzf` (`fzf-mcp:fzf`, slash trigger
`/fzf`), at `plugin/skills/fzf/SKILL.md`. It's a judgment layer over the 3 tools
above — no new tools of its own — that steers you toward `fuzzy_filter` for
a list already in hand, `fuzzy_search_files` / `fuzzy_search_content` for
filesystem walks, and flags when an indexed lookup (`everything-mcp`) would
be faster than fzf's live directory walk.

## Usage Examples

### Example 1: Find Configuration Files

Tell Claude:
```
Use fzf to search for all configuration files (config, .env, settings) in my project directory.
```

Claude will use the `fuzzy_search_files` tool to find matching files.

### Example 2: Filter List of Options

Tell Claude:
```
I have this list of packages: [express, react, vue, angular, svelte, next, nuxt, remix]
Use fzf to filter for packages containing "re"
```

Claude will use the `fuzzy_filter` tool to return: `express`, `react`, `svelte`

### Example 3: Search Code

Tell Claude:
```
Search for all occurrences of "async function" in my TypeScript files.
```

Claude will use the `fuzzy_search_content` tool to find matches.

## How It Works

fzf-mcp uses fzf's `--filter` mode to provide non-interactive fuzzy matching:

1. **File Search**: Generates a file list from the directory and pipes it to fzf
2. **List Filter**: Pipes the provided list to fzf for filtering
3. **Content Search**: Uses grep/findstr to find content, then filters with fzf

All matching is done server-side, returning only the filtered results to Claude.

## Fuzzy Matching Algorithm

fzf uses a sophisticated fuzzy matching algorithm that:
- Matches characters in order but not necessarily consecutive
- Scores matches based on character positions
- Prioritizes matches at word boundaries
- Supports exact matching with the `exact` option

**Examples:**
- Query `"abc"` matches: `"abc"`, `"a_b_c"`, `"aXbXc"`, `"AnyBigCat"`
- Query `"^music"` matches files starting with "music"
- Query `"mp3$"` matches files ending with "mp3"

## Troubleshooting

### fzf Not Found

**Error:** `fzf binary not found. Set the FZF_PATH environment variable to the absolute path of the fzf executable (see .mcp.json), or install fzf.`

**Solution:**
1. Install fzf (`winget install junegunn.fzf`), or let the install step fetch it.
2. Or set `FZF_PATH` in the MCP config. The value must be an **absolute** path — a
   relative or bare name is rejected on purpose (binary-planting defense).
3. Layout: a published install keeps the binary at `dist/bin/fzf.exe`; the Claude Code
   plugin ships `plugin/bundle/bin/fzf.exe`.

### No Results Found

**Causes:**
- Query doesn't match any items
- Directory doesn't exist or is empty
- Insufficient permissions to read directory

**Solutions:**
- Try a less specific query
- Verify directory path
- Check file permissions

### Windows-Specific Issues

**Issue:** File listing returns nothing in a large tree

**Solution:**
File listing uses Node's `fs` directly — no `dir`/`ls` subprocess — so a missing shell
command is not the cause. Check that the directory exists and is readable, and that
on-demand cloud stubs (OneDrive, iCloud, Dropbox) are materialized before you search.

## Development

```bash
# Clone repository
git clone https://github.com/danielsimonjr/fzf-mcp.git
cd fzf-mcp

bun install        # dependencies (Bun is the dev toolchain)
bun run build      # compile src/*.ts to dist/
bun run bundle     # regenerate the committed plugin/bundle/index.cjs
bun run test       # build, bundle, then the node --test suite
node dist/index.js # run the server locally (stdio)
```

CI rebuilds the bundle and fails when the committed `plugin/bundle/index.cjs` does not
match `src/`, so always commit the output of `bun run bundle` alongside a source change.

## Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Acknowledgments

- [fzf](https://github.com/junegunn/fzf) by Junegunn Choi - The amazing fuzzy finder
- [Model Context Protocol](https://modelcontextprotocol.io) by Anthropic

## Links

- **NPM Package:** https://www.npmjs.com/package/@danielsimonjr/fzf-mcp
- **GitHub Repository:** https://github.com/danielsimonjr/fzf-mcp
- **fzf Project:** https://github.com/junegunn/fzf
- **MCP Documentation:** https://modelcontextprotocol.io

## Recent updates

See [CHANGELOG.md](CHANGELOG.md) for recent changes.

---

**Made with ❤️ for the MCP community**
