"""Read the plain CalculiX beam deck specified by the verified sizing tasks."""

import math
from collections import Counter

from evalkit import Fail


def require(condition, reason):
    if not condition:
        raise Fail(reason)


def same(value, expected):
    return math.isclose(value, expected, rel_tol=1e-8, abs_tol=1e-8)


def read_blocks(source):
    blocks = []
    for line in source.splitlines():
        line = line.strip().upper()
        if not line or line.startswith("**"):
            continue
        if line.startswith("*"):
            keyword, *options = [value.strip() for value in line[1:].split(",")]
            params = {}
            for option in options:
                name, _, value = option.partition("=")
                require(name.strip() not in params, f"duplicate {keyword} option")
                params[name.strip()] = value.strip()
            blocks.append((keyword, params, []))
        else:
            require(blocks, "data before the first keyword")
            blocks[-1][2].append([value.strip() for value in line.rstrip(",").split(",")])
    return blocks


def read_model(source, spec):
    """Check physical inputs and return the submitted height and a solver deck with one tip probe."""
    ignored = {"HEADING", "NODE PRINT", "EL PRINT", "NODE FILE", "EL FILE", "NODE OUTPUT", "ELEMENT OUTPUT"}
    optional = {"NSET", "ELSET"}
    keywords = ["NODE", "ELEMENT", "MATERIAL", "ELASTIC", "BEAM SECTION", "STEP",
                "STATIC", "BOUNDARY", "CLOAD", "END STEP"]
    options = {"ELEMENT": {"TYPE", "ELSET"}, "MATERIAL": {"NAME"},
               "BEAM SECTION": {"ELSET", "MATERIAL", "SECTION"}, "STEP": {"NLGEOM"},
               "NSET": {"NSET"}, "ELSET": {"ELSET"}}
    model = {}
    sets = {"NSET": {}, "ELSET": {}}
    counts = Counter()
    ordered = []
    for keyword, params, data in read_blocks(source):
        if keyword in ignored:
            continue
        require(keyword in keywords or keyword in optional, f"unsupported keyword *{keyword}")
        require(params.keys() <= options.get(keyword, set()), f"unsupported *{keyword} options")
        if keyword in optional:
            name = params.get(keyword)
            require(name and name not in sets[keyword], f"*{keyword} needs a unique name")
            sets[keyword][name] = {int(value) for row in data for value in row}
            continue
        counts[keyword] += 1
        ordered.append(keyword)
        model[keyword] = (params, data)
    require(all(counts[keyword] == 1 for keyword in keywords), "need exactly one block for each model and load-case keyword")
    require(ordered.index("MATERIAL") + 1 == ordered.index("ELASTIC"), "*ELASTIC must follow *MATERIAL")
    require(ordered[-5:] == ["STEP", "STATIC", "BOUNDARY", "CLOAD", "END STEP"]
            or ordered[-5:] == ["STEP", "STATIC", "CLOAD", "BOUNDARY", "END STEP"],
            "use one linear static step with the support and load in that step")
    for keyword in ("MATERIAL", "STEP", "END STEP"):
        require(not model[keyword][1], f"*{keyword} has unexpected data")
    require(model["STEP"][0].get("NLGEOM", "NO") == "NO", "the load case is linear")
    require(len(model["STATIC"][1]) <= 1 and all(len(row) <= 4 and all(math.isfinite(float(v)) for v in row)
                                                for row in model["STATIC"][1]), "use a plain *STATIC step")

    nodes = {}
    for label, x, y, z in model["NODE"][1]:
        label = int(label)
        require(label > 0 and label not in nodes, "node labels must be unique positive integers")
        require(same(float(y), 0) and same(float(z), 0) and math.isfinite(float(x)),
                "the beam centreline must lie on the x axis")
        nodes[label] = float(x)
    require(nodes and len(set(nodes.values())) == len(nodes), "centreline positions must be distinct")
    root, tip = min(nodes, key=nodes.get), max(nodes, key=nodes.get)
    require(same(nodes[root], 0) and same(nodes[tip], spec["length_mm"]), "wrong beam span")

    element_options, element_rows = model["ELEMENT"]
    require(element_options.get("TYPE") == "B32", "use quadratic B32 beam elements")
    elements = {}
    intervals = []
    used_nodes = set()
    for label, start, middle, end in element_rows:
        label, start, middle, end = map(int, (label, start, middle, end))
        require(label > 0 and label not in elements, "element labels must be unique positive integers")
        a, m, b = (nodes[node] for node in (start, middle, end))
        # Midpoint within a millionth of the span: decks print coordinates at finite precision (a 160 mm span in
        # 60 elements is 2.666667 mm); an exact comparison rejected valid models whose spacing does not terminate.
        require(a < m < b and abs(m - (a + b) / 2) <= 1e-6 * spec["length_mm"],
                "elements must point along +x and have a midpoint node")
        elements[label] = (start, middle, end)
        intervals.append((a, b))
        used_nodes.update((start, middle, end))
    intervals.sort()
    require(intervals and used_nodes == nodes.keys()
            and intervals[0][0] == nodes[root] and intervals[-1][1] == nodes[tip]
            and all(left[1] == right[0] for left, right in zip(intervals, intervals[1:])),
            "mesh must be one connected beam without gaps or overlapping elements")

    section, section_data = model["BEAM SECTION"]
    group = section.get("ELSET")
    inline_group = element_options.get("ELSET")
    members = set(sets["ELSET"].get(group, ()))
    if group and group == inline_group:
        members.update(elements)
    require(section.get("SECTION") == "RECT" and members == elements.keys(),
            "apply one rectangular section to every element")
    material = model["MATERIAL"][0].get("NAME")
    require(material and section.get("MATERIAL") == material, "the section must use the declared material")
    [[modulus, poisson]] = model["ELASTIC"][1]
    modulus, poisson = float(modulus), float(poisson)
    require(same(modulus, spec["youngs_modulus_mpa"]) and same(poisson, spec["poisson_ratio"]),
            "wrong elastic constants")
    [[width, height]] = section_data
    width, height = float(width), float(height)
    require(same(width, spec["section_width_mm"]) and math.isfinite(height) and height > 0,
            "wrong rectangular dimensions; order is width, height")

    def node_set(label):
        return {int(label)} if label.isdigit() else sets["NSET"].get(label, set())

    fixed = set()
    for label, first, last, *rest in model["BOUNDARY"][1]:
        require(node_set(label) == {root} and (not rest or len(rest) == 1 and same(float(rest[0]), 0)),
                "only the root may be constrained and its imposed displacement must be zero")
        first_dof, last_dof = int(first), int(last or first)
        require(1 <= first_dof <= last_dof <= 6, "root DOFs must be in 1–6")
        fixed.update(range(first_dof, last_dof + 1))
    require(fixed == set(range(1, 7)), "the root must be fully fixed in DOFs 1–6")
    [[load_node, direction, force]] = model["CLOAD"][1]
    force = float(force)
    require(node_set(load_node) == {tip} and direction == "2" and same(force, -spec["tip_load_n"]),
            "wrong load: use the specified downward tip force only")

    # Recreate the validated submitted mesh and physical inputs, with grader-owned output cards.
    deck = ["*NODE", *(f"{label},{x:.12g},0,0" for label, x in nodes.items()),
            "*ELEMENT,TYPE=B32,ELSET=BEAM",
            *(",".join(map(str, (label, *connectivity))) for label, connectivity in elements.items()),
            "*MATERIAL,NAME=M", "*ELASTIC", f"{modulus:.12g},{poisson:.12g}",
            "*BEAM SECTION,ELSET=BEAM,MATERIAL=M,SECTION=RECT", f"{width:.12g},{height:.12g}",
            "*NSET,NSET=TIP", str(tip), "*STEP", "*STATIC", "*BOUNDARY", f"{root},1,6",
            "*CLOAD", f"{tip},2,{force:.12g}", "*NODE PRINT,NSET=TIP", "U", "*END STEP"]
    return height, tip, "\n".join(deck) + "\n"
