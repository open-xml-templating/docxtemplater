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

	it("should get identifiers from conditional, unary, array and object expressions", () => {
		expressionParser.filters.getimg = () => 0;
		const cases = [
			["x ? y : z", ["x", "y", "z"]],
			["!x", ["x"]],
			["[x, y]", ["x", "y"]],
			["{a: x, b: y}", ["x", "y"]],
			["x[foo]", ["x", "foo"]],
			["x.y(z)", ["x", "z"]],
			["foo | getimg:baz", ["foo", "baz"]],
			[
				"toString + constructor + hasOwnProperty",
				["toString", "constructor", "hasOwnProperty"],
			],
		];
		for (const [tag, identifiers] of cases) {
			expect(expressionParser(tag).getIdentifiers()).to.deep.equal(
				identifiers
			);
		}
	});

	it("should get object identifiers from conditional, unary, array, object and filter expressions", () => {
		expressionParser.filters.getimg = () => 0;
		expect(
			expressionParser("x ? y.z : !w").getObjectIdentifiers()
		).to.deep.equal({ x: {}, y: { z: {} }, w: {} });
		expect(
			expressionParser("[x, {a: y}]").getObjectIdentifiers()
		).to.deep.equal({ x: {}, y: {} });
		expect(
			expressionParser("foo | getimg:baz").getObjectIdentifiers()
		).to.deep.equal({ foo: {}, baz: {} });
		// x[foo.bar] reads the variable foo.bar, not a "foo" property of x
		expect(
			expressionParser("x[foo.bar]").getObjectIdentifiers()
		).to.deep.equal({ x: {}, foo: { bar: {} } });
		expect(
			expressionParser("toString + constructor").getObjectIdentifiers()
		).to.deep.equal({ toString: {}, constructor: {} });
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
});
