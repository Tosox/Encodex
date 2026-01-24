const vscode = require('vscode');
const encodings = require('./encodings');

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
	for (let i = 0; i < doc.lineCount; i++) {
		const line = doc.lineAt(i).text;
		if (/^\s*<\?xml/i.test(line)) {
			return line;
		}
	}
	return null;
}

/**
 * Normalize an XML encoding value into a stable lookup key.
 * XML encoding names are case-insensitive and often use '-' / '_' interchangeably.
 * Here we: trim, lowercase, and remove '-' and '_' and whitespace.
 *
 * @param {string} encodingDeclaration
 * @returns {string}
 */
function normalizeXMLEncodingKey(encodingDeclaration) {
	return (encodingDeclaration || '')
		.trim()
		.toLowerCase()
		.replace(/[\s_-]+/g, ''); // remove spaces, '_' and '-'
}

/**
 * Attempts to resolve an XML encoding declaration to a VS Code encoding id.
 * Strategy:
 *  1) normalize XML name
 *  2) special-case a few exceptions
 *  3) otherwise, accept if it matches VS Code’s known encoding ids
 *
 * @param {string} encodingDeclaration - e.g. "UTF-8", "iso-8859-1", "UTF-16"
 * @returns {string|null} VS Code encoding id or null if unsupported/unknown
 */
function resolveEncoding(encodingDeclaration) {
	const key = normalizeXMLEncodingKey(encodingDeclaration);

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
		vscode.workspace.onDidOpenTextDocument(doc => {
    		const editor = vscode.window.activeTextEditor;
    		if (editor && editor.document === doc) {
    			handleDocumentChange(editor);
    		}
    	})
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
function handleDocumentChange(editor) {
	if (!editor) {
        return;
    }

	const document = editor.document;
	if (document.languageId !== "xml") {
		return;
	}

	const xmlDeclaration = findXMLDeclaration(document);
	if (!xmlDeclaration) {
		console.log("[xml-encoding-resolver] No XML declaration found");
		return;
	}

	const encodingDeclaration = getEncodingFromLine(xmlDeclaration);
	if (!encodingDeclaration) {
		console.log("[xml-encoding-resolver] XML declaration does not specify encoding");
		return;
	}

	const encoding = resolveEncoding(encodingDeclaration);
	if (!encoding) {
		vscode.window.showErrorMessage(`${encodingDeclaration} encoding is not supported`);
		return;
	}

	if (document.encoding === encoding) {
		console.log(`[xml-encoding-resolver] Document encoding is already set to ${encoding}`);
		return;
	}

	vscode.workspace.openTextDocument(document.uri, { encoding })
        .then(
            doc => console.log(`[xml-encoding-resolver] Changed encoding for ${doc.fileName.split('\\').pop()} to ${encoding}`),
            error => vscode.window.showErrorMessage(`Error setting encoding for ${document.fileName.split('\\').pop()}: ${error.message}`)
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
