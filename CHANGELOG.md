# Changelog

## v0.1.0
* Extension is now explicitly focused on XML files
* Renamed extension to better reflect its actual purpose
* Encoding changes now use the official VS Code API
* Added a configurable limit for XML declaration scanning
* Added a re-open guard to avoid encoding evaluation loops
* Added a configuration setting to enable and disabled the automatic encoding detection
* Added a command to re-evaluate the encoding
* Added a configuration setting to toggle being notified if the detected encoding is unsupported
* Fixed an issue where opening a single XML file didn’t always trigger encoding detection
* Fixed Windows-specific path handling in log messages

## v0.0.1
* Initial release
