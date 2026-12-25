/**
 * Python harnesses. Player code is embedded as a string literal and exec'd in
 * its own namespace; results come back as one JSON string (the last
 * expression of the script). JSON string literals are valid Python literals.
 */
const lit = (s: string) => JSON.stringify(s);

const NORM = `
import json, math
def __bc_norm(v):
    if isinstance(v, bool) or v is None or isinstance(v, (int, str)):
        return v
    if isinstance(v, float):
        if math.isnan(v):
            return "NaN"
        return round(v, 6)
    if isinstance(v, (list, tuple)):
        return [__bc_norm(x) for x in v]
    if isinstance(v, dict):
        return {str(k): __bc_norm(x) for k, x in v.items()}
    return repr(v)

def __bc_err(e):
    if isinstance(e, SyntaxError):
        return f"SyntaxError on line {e.lineno}: {e.msg}"
    return f"{type(e).__name__}: {e}"
`;

/** Calls `fnName(*args)` for every case and reports the value or the exception. */
export function casesHarness(code: string, fnName: string, cases: { args: unknown[] }[]): string {
  return `${NORM}
__bc_code = ${lit(code)}
__bc_cases = json.loads(${lit(JSON.stringify(cases))})
__bc_ns = {"__name__": "your_code"}
__bc_setup = None
__bc_res = []
try:
    exec(compile(__bc_code, "your_code.py", "exec"), __bc_ns)
except Exception as e:
    __bc_setup = __bc_err(e)
if __bc_setup is None:
    __bc_fn = __bc_ns.get(${lit(fnName)})
    if not callable(__bc_fn):
        __bc_setup = "Couldn't find a function named ${fnName}. Keep the def line's name as it was."
    else:
        for __bc_c in __bc_cases:
            try:
                __bc_v = __bc_fn(*json.loads(json.dumps(__bc_c["args"])))
                __bc_res.append({"ok": True, "value": __bc_norm(__bc_v)})
            except Exception as e:
                __bc_res.append({"ok": False, "error": __bc_err(e)})
json.dumps({"setup": __bc_setup, "results": __bc_res})
`;
}

/** Runs the player's test_* functions against each implementation variant. */
export function testsHarness(tests: string, variants: { name: string; code: string }[]): string {
  return `${NORM}
import ast
__bc_tests_src = ${lit(tests)}
__bc_variants = json.loads(${lit(JSON.stringify(variants))})
__bc_out = {"syntax": None, "tests": [], "asserts": 0, "variants": []}
try:
    __bc_tree = ast.parse(__bc_tests_src)
    __bc_out["tests"] = [n.name for n in __bc_tree.body if isinstance(n, ast.FunctionDef) and n.name.startswith("test")]
    __bc_out["asserts"] = sum(1 for n in ast.walk(__bc_tree) if isinstance(n, ast.Assert))
except SyntaxError as e:
    __bc_out["syntax"] = __bc_err(e)
if __bc_out["syntax"] is None:
    for __bc_v in __bc_variants:
        __bc_ns = {"__name__": "bot_camp_tests"}
        __bc_entry = {"name": __bc_v["name"], "setup": None, "results": []}
        try:
            exec(compile(__bc_v["code"], "function.py", "exec"), __bc_ns)
            exec(compile(__bc_tests_src, "your_tests.py", "exec"), __bc_ns)
        except Exception as e:
            __bc_entry["setup"] = __bc_err(e)
        if __bc_entry["setup"] is None:
            for __bc_t in __bc_out["tests"]:
                try:
                    __bc_ns[__bc_t]()
                    __bc_entry["results"].append({"test": __bc_t, "status": "pass"})
                except AssertionError as e:
                    __bc_entry["results"].append({"test": __bc_t, "status": "fail", "message": str(e)})
                except Exception as e:
                    __bc_entry["results"].append({"test": __bc_t, "status": "error", "message": __bc_err(e)})
        __bc_out["variants"].append(__bc_entry)
json.dumps(__bc_out)
`;
}
