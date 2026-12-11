const { expect, expectToThrow, wrapMultiError } = require("../utils.js");

const Errors = require("../../errors.js");
const expressionParser = require("../../expressions.js");
const TxtTemplater = require("../../text.js");

describe("Text templating", () => {
	it("should be possible to template text files", () => {
		const doc = new TxtTemplater("Hello {user}, how are you ?");
		expect(doc.render({ user: "John" })).to.be.equal(
			"Hello John, how are you ?"
		);
	});

	it("should interpolate booleans and dates as text", () => {
		const date = new Date("2024-01-01T00:00:00Z");
		const doc = new TxtTemplater("{bool} | {date}");
		expect(doc.render({ bool: true, date })).to.equal(
			`true | ${date.toString()}`
		);
	});

	it("should render an empty object as [object Object]", () => {
		const doc = new TxtTemplater("{object}");
		expect(doc.render({ object: {} })).to.equal("[object Object]");
	});

	it("should interpolate nested arrays and byte arrays as text data", () => {
		const doc = new TxtTemplater("{array} | {bytes}");
		expect(
			doc.render({
				array: [["a", "b"], 0, false, "c"],
				bytes: new Uint8Array([65, 66]),
			})
		).to.equal("a,b0falsec | 65,66");
	});

	it("should not regress if data contains XML corrupt characters", () => {
		const doc = new TxtTemplater("Hello {user}, how are you ?");
		expect(doc.render({ user: "John\u0002" })).to.be.equal(
			"Hello John\u0002, how are you ?"
		);
	});

	it("should be possible to template text files with expressionParser", () => {
		const doc = new TxtTemplater("Hello {user + age}, how are you ?", {
			parser: expressionParser,
		});
		expect(doc.render({ user: "John ", age: 12 })).to.be.equal(
			"Hello John 12, how are you ?"
		);
	});

	it("should be possible to template xml files with expressionParser", () => {
		const doc = new TxtTemplater("<t>&gt;  {user}</t>", {
			parser: expressionParser,
		});
		expect(doc.render({ user: "<zaza> ", age: 12 })).to.be.equal(
			"<t>&gt;  <zaza> </t>"
		);
	});

	it("should be possible to use loops", () => {
		const doc = new TxtTemplater(
			"Hello {#users}{name},{/users} how are you ?",
			{
				parser: expressionParser,
			}
		);
		expect(
			doc.render({ users: [{ name: "John" }, { name: "Baz" }] })
		).to.be.equal("Hello John,Baz, how are you ?");
	});

	it("should throw specific error if loop not closed", () => {
		const expectedError = wrapMultiError({
			name: "TemplateError",
			message: "Unclosed loop",
			properties: {
				id: "unclosed_loop",
				xtag: "users",
				offset: 6,
			},
		});

		expectToThrow(
			() => new TxtTemplater("Hello {#users}"),
			Errors.XTTemplateError,
			expectedError
		);
	});

	it("should work with xml-namespace", () => {
		const doc = new TxtTemplater(
			'<?xml version="1.0" encoding="UTF-8”?> Hello {name}'
		);
		expect(doc.render({ name: "John" })).to.be.equal(
			'<?xml version="1.0" encoding="UTF-8”?> Hello John'
		);
	});

	it("should not regress with paragraphLoop: true or linebreaks: true", () => {
		const doc = new TxtTemplater("Text {#users}{name}{/}", {
			paragraphLoop: true,
			linebreaks: true,
		});
		expect(doc.render({ users: [{ name: "John\nFoo" }] })).to.be.equal(
			"Text John\nFoo"
		);
	});

	it("should be possible to render special characters in the output", () => {
		const doc = new TxtTemplater("Text {name}", {
			linebreaks: true,
		});
		expect(doc.render({ name: "&& <n>Baz</n> &nbsp;" })).to.be.equal(
			"Text && <n>Baz</n> &nbsp;"
		);
	});

	it("should be possible to use < and > as delimiters", () => {
		const doc = new TxtTemplater("Hello <name>", {
			delimiters: {
				start: "<",
				end: ">",
			},
		});
		expect(doc.render({ name: "John" })).to.be.equal("Hello John");
	});

	it("should throw error if rendering error occurs", () => {
		const doc = new TxtTemplater("Hello <name>", {
			delimiters: {
				start: "<",
				end: ">",
			},
			parser(tag) {
				return {
					get() {
						throw new Error(`Error in get for ${tag}`);
					},
				};
			},
		});
		const expectedError = {
			name: "ScopeParserError",
			message: "Scope parser execution failed",
			properties: {
				id: "scopeparser_execution_failed",
				scope: {
					name: "John",
				},
				xtag: "name",
				offset: 6,
				rootError: {
					message: "Error in get for name",
				},
			},
		};

		expectToThrow(
			() => {
				doc.render({ name: "John" });
			},
			Errors.XTTemplateError,
			wrapMultiError(expectedError)
		);
	});

	describe("Async", () => {
		it("should interpolate resolved non-string values as text", async () => {
			const doc = new TxtTemplater("{bool} | {array}");
			const result = await doc.renderAsync({
				bool: Promise.resolve(true),
				array: Promise.resolve([["a", "b"]]),
			});
			expect(result).to.equal("true | a,b");
		});

		it("should work", async () => {
			const doc = new TxtTemplater("Hello {name}", {});
			const result = await doc.renderAsync({
				name: new Promise((resolve) => {
					resolve("John");
				}),
			});
			expect(result).to.equal("Hello John");
		});
	});
});
