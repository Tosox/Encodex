const assert = require('assert');

const vscodeMocks = require('../mocks/vscode-mocks');
const extension = require('../../src/extension');

suite('Test getEncodingFromLine', () => {
	test('Simple test', () => {
		var enc = extension.getEncodingFromLine(`<?xml version="1.0" encoding="windows-1251"?>`);
		assert.strictEqual(enc, "windows-1251");
	});

	test('Usage of whitespaces', () => {
		var enc = extension.getEncodingFromLine(`  <?xml              encoding =    "utf-16" ?>`);
		assert.strictEqual(enc, "utf-16");
	});

	test('No encoding specified', () => {
		var enc = extension.getEncodingFromLine(`<?xml version="1.0"?>`);
		assert.strictEqual(enc, null);
	});

	test('Invalid XML declaration', () => {
		var enc = extension.getEncodingFromLine(`<xml encoding="utf-8"?>`);
		assert.strictEqual(enc, null);
	});

	test('Empty string', () => {
		var enc = extension.getEncodingFromLine(``);
		assert.strictEqual(enc, null);
	});
});

suite('Test findXMLDeclaration', () => {
	test('Simple test', () => {
		var mock = vscodeMocks.createMockTextDocument([
			`<?xml version="1.0" encoding="windows-1251"?>`
		]);
		var xmlDeclaration = extension.findXMLDeclaration(mock);
		assert.strictEqual(xmlDeclaration, `<?xml version="1.0" encoding="windows-1251"?>`);
	});

	test('Advanced test', () => {
		var mock = vscodeMocks.createMockTextDocument([
			`#include "../character_desc.xml"`,
			``,
			`<?xml encoding="windows-1251"?>`,
			`<string_table>`,
			`  <!-- I said come in, don't stand there! -->`,
			`  <string id="name_duty_0">`,
			`    <text>Андрей</text>`,
			`  </string>`,
			`</string_table>`,
			``
		]);
		var xmlDeclaration = extension.findXMLDeclaration(mock);
		assert.strictEqual(xmlDeclaration, `<?xml encoding="windows-1251"?>`);
	});

	test('Usage of whitespaces', () => {
		var mock = vscodeMocks.createMockTextDocument([
			`  <?xml version="1.0" encoding="windows-1251"?>`,
			``
		]);
		var xmlDeclaration = extension.findXMLDeclaration(mock);
		assert.strictEqual(xmlDeclaration, `  <?xml version="1.0" encoding="windows-1251"?>`);
	});

	test('Invalid XML declaration', () => {
		var mock = vscodeMocks.createMockTextDocument([
			`?xml encoding="windows-1251"?>`,
			`<root>`,
			`  <quote>50,000 People Used to Live Here. Now It's a Ghost Town</quote>`,
			`</root>`
		]);
		var xmlDeclaration = extension.findXMLDeclaration(mock);
		assert.strictEqual(xmlDeclaration, null);
	});

	test('Empty document', () => {
		var mock = vscodeMocks.createMockTextDocument([]);
		var xmlDeclaration = extension.findXMLDeclaration(mock);
		assert.strictEqual(xmlDeclaration, null);
	});
});

suite('Test normalizeXMLEncodingKey', () => {
	test('Normalizes UTF-8 variants', () => {
		assert.strictEqual(extension.normalizeXMLEncodingKey('UTF-8'), 'utf8');
		assert.strictEqual(extension.normalizeXMLEncodingKey('utf_8'), 'utf8');
		assert.strictEqual(extension.normalizeXMLEncodingKey('  UtF - 8  '), 'utf8');
	});

	test('Normalizes ISO-8859-1 variants', () => {
		assert.strictEqual(extension.normalizeXMLEncodingKey('ISO-8859-1'), 'iso88591');
		assert.strictEqual(extension.normalizeXMLEncodingKey('iso_8859_1'), 'iso88591');
		assert.strictEqual(extension.normalizeXMLEncodingKey('  iso - 8859 - 1  '), 'iso88591');
	});

	test('Keeps already-canonical names stable', () => {
		assert.strictEqual(extension.normalizeXMLEncodingKey('windows1251'), 'windows1251');
		assert.strictEqual(extension.normalizeXMLEncodingKey('  windows1251  '), 'windows1251');
	});

	test('Handles null/undefined/empty safely', () => {
		assert.strictEqual(extension.normalizeXMLEncodingKey(null), '');
		assert.strictEqual(extension.normalizeXMLEncodingKey(undefined), '');
		assert.strictEqual(extension.normalizeXMLEncodingKey(''), '');
		assert.strictEqual(extension.normalizeXMLEncodingKey('   '), '');
	});
});

suite('Test resolveEncoding', () => {
	test('Resolves special mappings', () => {
		assert.strictEqual(extension.resolveEncoding('utf-16'), 'utf16le');
		assert.strictEqual(extension.resolveEncoding('UTF_16'), 'utf16le');

		assert.strictEqual(extension.resolveEncoding('ascii'), 'utf8');
		assert.strictEqual(extension.resolveEncoding('US-ASCII'), 'utf8');

		assert.strictEqual(extension.resolveEncoding('big5'), 'cp950');
		assert.strictEqual(extension.resolveEncoding('big5-hkscs'), 'big5hkscs');
	});

	test('Resolves supported encodings via normalization', () => {
		assert.strictEqual(extension.resolveEncoding('utf-8'), 'utf8');
		assert.strictEqual(extension.resolveEncoding('UTF8'), 'utf8');

		assert.strictEqual(extension.resolveEncoding('windows-1251'), 'windows1251');
		assert.strictEqual(extension.resolveEncoding('WINDOWS_1251'), 'windows1251');

		assert.strictEqual(extension.resolveEncoding('iso-8859-1'), 'iso88591');
		assert.strictEqual(extension.resolveEncoding('ISO_8859_1'), 'iso88591');

		assert.strictEqual(extension.resolveEncoding('koi8-r'), 'koi8r');
		assert.strictEqual(extension.resolveEncoding('koi8-u'), 'koi8u');
	});

	test('Returns null for unknown encodings', () => {
		assert.strictEqual(extension.resolveEncoding('utf-32'), null);
		assert.strictEqual(extension.resolveEncoding('some-made-up-encoding'), null);
		assert.strictEqual(extension.resolveEncoding(''), null);
		assert.strictEqual(extension.resolveEncoding('   '), null);
		assert.strictEqual(extension.resolveEncoding(null), null);
	});
});
