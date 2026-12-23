const expressionParser = require("../../expressions.js");
const expressionParserIE11 = require("../../expressions-ie11.js");
const { expect } = require("../utils.js");

describe("Angular parser", () => {
	it("should be possible to disable 'dot notation' with dot inside string : '(.)' ", () => {
		expect(
			expressionParser
				.configure()("'(.)'", {
					tag: 33,
					scopePath: [],
				})
				.get(12, { scopePathItem: [], scopeList: [] })
		).to.equal("(this)");
		// This is usually not what we want, because here the expression is a string
	});

	it("should be possible to disable 'dot notation' with dot inside string : '(.)' ", () => {
		expect(
			expressionParser
				.configure({ handleDotThis: false })("'(.)'", {
					tag: 33,
					scopePath: [],
				})
				.get(12, { scopePathItem: [], scopeList: [] })
		).to.equal("(.)");
	});

	it("should work", () => {
		expect(
			expressionParser("x+x", {
				tag: {
					value: "x+x",
				},
				scopePath: [],
			}).get({ x: 1 }, { scopePathItem: [] })
		).to.equal(2);

		expect(
			expressionParser("x(y)", {
				scopePath: [],
			}).get(
				{
					x(y) {
						return y * 2;
					},
					y: 3,
				},
				{ scopePathItem: [] }
			)
		).to.equal(6);
	});

	it("should work with ie 11", () => {
		const result = expressionParserIE11("x+x", {
			tag: {
				value: "x+x",
			},
			scopePath: [],
		}).get({ x: 1 }, { scopePathItem: [] });
		expect(result).to.equal(2);
	});

	it("should be able to get object identifiers", () => {
		expect(
			expressionParser("(x.y.z + x.m) / a").getObjectIdentifiers()
		).to.deep.equal({ a: {}, x: { m: {}, y: { z: {} } } });

		expect(
			expressionParser("x(a.b.c)").getObjectIdentifiers()
		).to.deep.equal({
			x: {},
			a: { b: { c: {} } },
		});
	});

	it("should be able to get object identifiers ie11", () => {
		expect(
			expressionParserIE11("(x.y.z + x.m) / a").getObjectIdentifiers()
		).to.deep.equal({ a: {}, x: { m: {}, y: { z: {} } } });

		expect(
			expressionParserIE11("x(a.b.c)").getObjectIdentifiers()
		).to.deep.equal({
			x: {},
			a: { b: { c: {} } },
		});
	});

	it("should be able to getIdentifiers", () => {
		expressionParser.filters.getimg = () => 0;

		expect(
			expressionParser("x+x", {
				scopePath: [],
				tag: {
					value: "x+x",
				},
			}).getIdentifiers()
		).to.deep.equal(["x"]);
		expect(
			expressionParser("x+users", {
				scopePath: [],
				tag: {
					value: "x+users",
				},
			}).getIdentifiers()
		).to.deep.equal(["x", "users"]);
		expect(
			expressionParser("users<= 3 && users!= 0 | getimg:foo", {
				scopePath: [],
				tag: {
					value: "users<= 3 && users!= 0 | getimg:foo",
				},
			}).getIdentifiers()
		).to.deep.equal(["users", "foo"]);
	});

	it("should be able to getIdentifiers with ie 11", () => {
		expressionParserIE11.filters.getimg = function name() {
			return 0;
		};
		expect(
			expressionParserIE11("x+x", {
				tag: {
					value: "x+x",
				},
			}).getIdentifiers()
		).to.deep.equal(["x"]);
		expect(
			expressionParserIE11("x+users", {
				tag: {
					value: "x+users",
				},
			}).getIdentifiers()
		).to.deep.equal(["x", "users"]);
		expect(
			expressionParserIE11("users<= 3 && users!= 0 | getimg:foo", {
				tag: {
					value: "x+x",
				},
			}).getIdentifiers()
		).to.deep.equal(["users", "foo"]);
	});

	it("should collect identifiers from nested expressions", () => {
		const parser = expressionParser.configure({
			filters: { getimg: (value) => value },
		});
		const cases = [
			["x ? y.z : !w", ["x", "y", "w"], { x: {}, y: { z: {} }, w: {} }],
			["[x, {a: y}]", ["x", "y"], { x: {}, y: {} }],
			["{[x]: y}", ["x", "y"], { x: {}, y: {} }],
			["x[foo.bar]", ["x", "foo"], { x: {}, foo: { bar: {} } }],
			["x.y(z)", ["x", "z"], { x: { y: {} }, z: {} }],
			["foo | getimg:baz", ["foo", "baz"], { foo: {}, baz: {} }],
			["getUser(id).name", ["getUser", "id"], { getUser: {}, id: {} }],
			[
				"(primary || fallback).name",
				["primary", "fallback"],
				{ primary: {}, fallback: {} },
			],
		];
		for (const [tag, identifiers, objectIdentifiers] of cases) {
			const expression = parser(tag);
			expect(expression.getIdentifiers(), tag).to.deep.equal(identifiers);
			expect(expression.getObjectIdentifiers(), tag).to.deep.equal(
				objectIdentifiers
			);
		}
	});

	it("should not inspect configured literal values as expression nodes", () => {
		const literal = { type: "Identifier", name: "label" };
		const parser = expressionParser.configure({
			literals: { objectLiteral: literal, arrayLiteral: [literal] },
		});
		const expression = parser("[objectLiteral, arrayLiteral]");
		expect(expression.getIdentifiers()).to.deep.equal([]);
		expect(expression.getObjectIdentifiers()).to.deep.equal({});
	});

	it("should collect and deduplicate identifiers inherited from Object.prototype", () => {
		const expression = expressionParserIE11(
			"toString + constructor + hasOwnProperty + toString"
		);
		expect(expression.getIdentifiers()).to.deep.equal([
			"toString",
			"constructor",
			"hasOwnProperty",
		]);
		expect(expression.getObjectIdentifiers()).to.deep.equal({
			toString: {},
			constructor: {},
			hasOwnProperty: {},
		});
	});

	it("should collect __proto__ as an own key without changing the result prototype", () => {
		const identifiers =
			expressionParser("record.__proto__").getObjectIdentifiers().record;
		expect(Object.getPrototypeOf(identifiers)).to.equal(Object.prototype);
		expect(Object.keys(identifiers)).to.deep.equal(["__proto__"]);
		expect(
			Object.getOwnPropertyDescriptor(identifiers, "__proto__").value
		).to.deep.equal({});
	});
});
