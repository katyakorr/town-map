"""Seasonal additions keyed to connected components of the stock GLBs."""
from dataclasses import dataclass, field


@dataclass(frozen=True)
class WinterScene:
    caps: dict
    banks: tuple
    trees: tuple = ()
    firs: tuple = ()
    lit_panes: tuple = ()
    # Remove only summer plants and their free-standing trunks.
    summer_parts: dict = field(default_factory=dict)
    settled_snow: tuple = ()


SCENES = {
    'artkommunalka': WinterScene(
        caps={'roof': {0: .094, 1: .050, 2: .061}},
        summer_parts={'stone': (86, 87)},
        trees=(('yard tree', 3., -.67, 1.96, dict(rotate=.15, compact=.59, full=True)),),
        banks=((-2.76, 1.96, .54, .24, .12), (1.66, 2.03, .44, .23, .102),
               (3.01, -.90, .38, .36, .12), (-2.89, -1.78, .43, .32, .097)),
        lit_panes=((0, 2), (1, 2), (3, 2), (6, 2)),
    ),
    'dom-samovara': WinterScene(
        caps={'roof': {0: .099, 1: .051}},
        firs=(('planter fir', -3.04, 1.45, .69, .18, 1.62, dict(base=.534)),),
        banks=((-2.85, 1.86, .46, .23, .094), (.86, 2.01, .49, .22, .13),
               (2.99, 1.47, .32, .37, .128), (-3.03, -1.67, .30, .39, .127)),
        lit_panes=((2, 2), (4, 2), (5, 2)),
    ),
    'dushistye-radosti': WinterScene(
        caps={'roof': {50: .093}},
        # These three caps sat on summer plants in the cart.
        summer_parts={'stone': (86, 87, 88)},
        trees=(('street shrub', -2.80, 1.69, .81, dict(rotate=-.32, compact=.78, full=True)),),
        banks=((-2.87, 1.72, .33, .28, .11), (.52, 1.76, .27, .23, .091),
               (2.78, 1.54, .34, .39, .124), (2.99, -1.64, .26, .37, .104)),
        settled_snow=(((1.48, .768, 1.882), (.42, .138, .191)),),
        lit_panes=((0, 2), (1, 2), (5, 2), (6, 2), (12, 2)),
    ),
    'flood-scale': WinterScene(
        caps={'stone': {1: .079, 2: .061}, 'roof': {0: .022, 1: .024, 2: .021}},
        trees=(('raised bank shrub', 2.47, -1.15, .95,
                dict(base=.753, rotate=.23, compact=.75, full=True)),
               ('rear shrub', -2.82, -1.56, .64, dict(rotate=-.8, compact=.64))),
        banks=((-2.86, -1.51, .42, .34, .117), (-.93, -1.55, .61, .30, .118),
               (2.73, 1.78, .51, .22, .102), (-2.62, 1.83, .51, .23, .09)),
    ),
    'kalachnaya': WinterScene(
        caps={'roof': {53: .102}},
        firs=(('planter fir', -2.12, 1.54, .89, .22, .64, dict(base=.534, decorated=True)),),
        trees=(('planter shrub', 2.10, 1.54, .56,
                dict(base=.535, rotate=-.6, compact=.85, full=True)),),
        banks=((-2.55, 1.65, .20, .27, .105), (-.39, 1.67, .42, .22, .092),
               (2.55, 1.64, .20, .29, .13), (2.57, -1.56, .27, .29, .094)),
        lit_panes=((0, 2), (1, 2), (3, 2), (4, 2)),
    ),
    'kolomenskaya-pastila': WinterScene(
        # The fabric awning and its stripes remain visible under the sign.
        caps={'roof': {0: .101}},
        summer_parts={'wood': (38, 39)},
        trees=(('garden tree', 2.47, .50, 1.63,
                dict(rotate=.28, compact=.67, snow=.064, full=True)),),
        banks=((2.42, .99, .42, .27, .12), (1.76, .41, .32, .22, .091),
               (-2.53, -.84, .43, .30, .14), (-2.55, 2.04, .42, .24, .096),
               (2.27, 2.07, .49, .24, .13)),
        lit_panes=((1, 2), (3, 2), (4, 2), (12, 0), (15, 0)),
    ),
    'kolomensky-patefon': WinterScene(
        caps={'roof': {0: .096, 1: .056}},
        firs=(('planter fir', 2.66, 1.68, .87, .21, 1.2, dict(base=.534)),),
        banks=((-3.05, 2.22, .35, .19, .098), (-.83, 2.18, .38, .20, .09),
               (3.16, 1.82, .26, .34, .112), (2.92, -1.62, .32, .39, .118)),
        lit_panes=((2, 2), (4, 2), (5, 2), (8, 2)),
    ),
    'kolomna-hotel': WinterScene(
        caps={'roof': {5: .091, 6: .053}, 'stone': {382: .069, 383: .082, 389: .045}},
        firs=(('planter fir', -2.60, 2.25, 1.02, .25, 1.16, dict(base=.497, decorated=True)),),
        trees=(('planter shrub', 2.60, 2.25, .71,
                dict(base=.50, rotate=-.41, compact=.92, full=True)),),
        banks=((-3.31, 2.18, .38, .37, .129), (-1.24, 2.47, .47, .24, .094),
               (1.15, 2.46, .50, .26, .118), (3.31, 2.18, .36, .34, .109),
               (3.41, -2.46, .30, .23, .114)),
        lit_panes=tuple((idx, 2) for idx in (0, 1, 3, 4, 5, 6, 47, 53, 89, 105, 113, 149,
                                             175, 191, 209, 224, 232, 263, 287, 301)),
    ),
    'kuznechnaya-sloboda': WinterScene(
        caps={'roof': {1: .092, 5: .066, 6: .069}},
        # These components have a green material and form the facade and gable.
        summer_parts={'leaves': ()},
        firs=(('forge fir', 3.18, 1.42, 1.12, .29, 1.7, {}),),
        banks=((-3.28, 1.97, .35, .19, .098), (-1.64, 1.67, .38, .23, .112),
               (3.18, 1.57, .41, .31, .13), (3.26, -1.72, .28, .33, .11)),
        lit_panes=((1, 2), (2, 2), (5, 2), (8, 2)),
    ),
    'lazhechnikov-estate': WinterScene(
        caps={'roof': {0: .098, 1: .025, 2: .025}},
        trees=(('planter shrub', 3.74, -1.88, .66,
                dict(base=.535, rotate=1.1, compact=.68, full=True)),
               ('gate tree', 3.24, 2.80, 1.39, dict(rotate=-.70, compact=.64, snow=.069, full=True))),
        banks=((-3.34, 2.84, .48, .24, .124), (-.20, 2.73, .49, .22, .104),
               (3.51, 2.84, .45, .25, .15), (3.74, -2.46, .29, .25, .106),
               (-3.78, -.94, .36, .45, .107)),
        lit_panes=((0, 2), (1, 2), (6, 2), (12, 2), (15, 2)),
    ),
    'pastila-factory': WinterScene(
        caps={'roof': {0: .099, 1: .093}},
        # The flat components are labels on the factory gate.
        summer_parts={'leaves': (2, 3)},
        trees=(('planter shrub', -3.12, 1.80, .64,
                dict(base=.535, rotate=-.65, compact=.69, full=True)),),
        firs=(('planter fir', 3.15, 1.80, .89, .205, 2.1, dict(base=.534)),),
        banks=((-3.17, 2.25, .28, .15, .096), (-1.72, 1.93, .38, .25, .10),
               (1.71, 2.05, .49, .24, .14), (3.29, -1.50, .26, .42, .122)),
        lit_panes=((2, 2), (3, 2), (11, 2)),
    ),
    'rulki-vverh': WinterScene(
        caps={'roof': {0: .105}},
        summer_parts={'leaves': (9, 10)},
        firs=(('planter fir', -2.80, 1.94, .95, .22, 1.85, dict(base=.534, decorated=True)),),
        trees=(('planter shrub', 2.82, -.94, .67,
                dict(base=.535, rotate=1.65, compact=.72, full=True)),),
        banks=((-2.91, 2.47, .39, .21, .11), (-1.14, 2.36, .54, .26, .127),
               (3.18, 1.96, .29, .29, .12), (3.13, -.42, .24, .44, .099),
               (-2.92, -1.70, .31, .41, .10)),
        lit_panes=((8, 2), (10, 2)),
    ),
    'toy-museum': WinterScene(
        caps={'roof': {1: .099, 2: .034, 3: .034}},
        trees=(('planter shrub', -2.94, 1.52, .66,
                dict(base=.535, rotate=-.9, compact=.71, full=True)),),
        firs=(('garden fir', 2.62, -1.75, .96, .23, 1.25, {}),),
        banks=((-3.22, 1.97, .29, .20, .12), (-.98, 1.87, .53, .25, .092),
               (3.20, 2.02, .19, .23, .105), (2.63, -1.79, .44, .30, .139)),
        lit_panes=((3, 2), (5, 2)),
    ),
}
