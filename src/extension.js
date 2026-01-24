const vscode = require('vscode');
const path = require('path');
const encodings = require('./encodings');

const CONFIG_SECTION_NAME = 'xmlEncodingResolver';
const reopenInProgress = new Set();

/**
 * 
 * @param {string} section - The configuration name
 * @param {any} defaultValue - The value that should be returned when no value could be found
 * @returns {any} The value `section` denotes or the default
 */
function getConfig(section, defaultValue) {
	return vscode.workspace.getConfiguration(CONFIG_SECTION_NAME)
		.get(section, defaultValue);
}

/**
 * Extracts encoding from an XML declaration line
 * @param {string} line - A line of text
 * @returns {string | null} The extracted encoding or null if not found
 */
function getEncodingFromLine(line) {
	const match = line.match(/<\?xml\s+[^>]*?encoding\s*=\s*(['"])(.*?)\1/i);
	return match ? match[2] : null;
}

/**
 * Finds the XML declaration in a document
 * @param {vscode.TextDocument} doc - The document to search
 * @returns {string | null} The XML declaration line, or null if not found
 */
function findXMLDeclaration(doc) {
	const maxLinesSetting = getConfig('maxPrologScanLines', 20);
	const maxLines = Math.max(
		1,
		Math.min(doc.lineCount, Number.isFinite(maxLinesSetting) ? maxLinesSetting : 20)
	);

	for (let i = 0; i < maxLines; i++) {
		const line = doc.lineAt(i).text;
		if (/^\s*<\?xml/i.test(line)) {
			return line;
		}
	}

	return null;
}

/**
 * Normalize an XML encoding value into a stable lookup key
 * @param {string} encodingDeclaration - The encoding declaration
 * @returns {string} The normalized encoding
 */
function normalizeXMLEncodingKey(encodingDeclaration) {
	return (encodingDeclaration || '')
		.trim()
		.toLowerCase()
		.replace(/[\s_-]+/g, '');
}

/**
 * Attempts to resolve an XML encoding declaration to a VS Code encoding id
 * @param {string} encodingDeclaration - The encoding declaration
 * @returns {string | null} VS Code encoding id or null if unknown
 */
function resolveEncoding(encodingDeclaration) {
	const key = normalizeXMLEncodingKey(encodingDeclaration);

	// NOTE: utf16 could also map to utf16be
	const SPECIAL_MAPPINGS = {
		utf16: 'utf16le',
		ascii: 'utf8',
		usascii: 'utf8',
		big5: 'cp950',
		big5hkscs: 'big5hkscs',
	};

	const special = SPECIAL_MAPPINGS[key];
	if (special) {
		return special;
	}

	if (encodings.SUPPORTED_VSC_ENCODINGS.has(key)) {
		return key;
	}

	return null;
}

/**
 * This method is called when the extension is activated
 * @param {vscode.ExtensionContext} context - The extension context
 */
function activate(context) {
	handleDocumentChange(vscode.window.activeTextEditor);

	context.subscriptions.push(
		vscode.window.onDidChangeActiveTextEditor(handleDocumentChange)
	);

	context.subscriptions.push(
		vscode.workspace.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration('xmlEncodingResolver.enabled')) {
				handleDocumentChange(vscode.window.activeTextEditor);
			}
		})
	);

	context.subscriptions.push(
		vscode.commands.registerCommand(
			'xmlEncodingResolver.reevaluateEncoding',
			() => handleDocumentChange(vscode.window.activeTextEditor, true)
		)
	);
}

/**
 * This method is called when the extension is deactivated
 */
function deactivate() {
	// Clean up if necessary
}

/**
 * Handles document change events
 * @param {vscode.TextEditor | undefined} editor - The active text editor
 */
function handleDocumentChange(editor, force = false) {
	if (!force && !getConfig('enabled', true)) {
		return;
	}

	if (!editor) {
        return;
    }

	const document = editor.document;
	const uriKey = document.uri.toString();

	if (reopenInProgress.has(uriKey)) {
		return;
	}

	if (document.languageId !== "xml") {
		return;
	}

	const xmlDeclaration = findXMLDeclaration(document);
	if (!xmlDeclaration) {
		console.warn("[xml-encoding-resolver] No XML declaration found");
		return;
	}

	const encodingDeclaration = getEncodingFromLine(xmlDeclaration);
	if (!encodingDeclaration) {
		console.warn("[xml-encoding-resolver] XML declaration does not specify encoding");
		return;
	}

	const encoding = resolveEncoding(encodingDeclaration);
	if (!encoding) {
		const msg = `Unsupported encoding in XML declaration: ${encodingDeclaration}`;
		if (getConfig('notifyOnUnsupportedEncoding', true)) {
			vscode.window.showWarningMessage(msg);
		} else {
			console.warn(`[xml-encoding-resolver] ${msg}`);
		}
		return;
	}

	if (document.encoding === encoding) {
		console.log(`[xml-encoding-resolver] Document encoding is already set to ${encoding}`);
		return;
	}

	reopenInProgress.add(uriKey);
	vscode.workspace.openTextDocument(document.uri, { encoding: encoding })
        .then(
            doc => {
				console.log(`[xml-encoding-resolver] Changed encoding for ${path.basename(doc.fileName)} to ${encoding}`);
				reopenInProgress.delete(uriKey);
			},
            error => {
				vscode.window.showErrorMessage(`Error setting encoding for ${path.basename(document.fileName)}: ${error.message}`);
				reopenInProgress.delete(uriKey);
			}
        );
}

module.exports = {
	// Tests
	getEncodingFromLine,
	findXMLDeclaration,
	normalizeXMLEncodingKey,
	resolveEncoding,

	// VS Code API
	activate,
	deactivate
}
