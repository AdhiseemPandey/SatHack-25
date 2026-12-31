"""Train local scanners without modifying the input dataset."""
import argparse
import os
from model_registry import build, KINDS, MODEL_DIR


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', choices=(*KINDS, 'all'), default='all')
    parser.add_argument('--use-accumulated-data', choices=('true', 'false'), default='true')
    args = parser.parse_args()
    train(args.model, args.use_accumulated_data == 'true')


def train(model_type, accumulated):
    os.chdir(MODEL_DIR.parent)
    MODEL_DIR.mkdir(exist_ok=True)
    for kind in KINDS if model_type == 'all' else (model_type,):
        model = build(kind)
        info = model.train(use_accumulated_data=accumulated)
        temp = MODEL_DIR / f'{kind}.tmp'
        if not model.save_model(temp):
            raise RuntimeError(f'Could not save {kind}')
        temp.replace(MODEL_DIR / f'{kind}.joblib')
        print(f"{kind}: {info['total_samples']} examples, {info['test_samples']} held out")


if __name__ == '__main__':
    main()
