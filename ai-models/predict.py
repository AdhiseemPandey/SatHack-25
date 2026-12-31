#!/usr/bin/env python3
"""JSON-only inference entry point used by the Node API.

Usage: python predict.py <email|transaction|daily_usage> < payload.json
"""
import contextlib
import io
import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)


def json_default(value):
    if hasattr(value, "item"):
        return value.item()
    if isinstance(value, set):
        return list(value)
    return str(value)


def manage(action, payload):
    from data_storage import data_storage
    from model_registry import KINDS
    from train_all_models import train
    if action == 'stats':
        return {'success': True, 'statistics': data_storage.get_stats()}
    if action == 'train':
        kind = payload.get('modelType', 'all')
        if kind not in (*KINDS, 'all'):
            return {'error': 'Invalid model type'}
        train(kind, payload.get('useAccumulatedData', True))
        return {'success': True}
    kind = payload.get('dataType')
    if action == 'clear' and kind in (*KINDS, 'all'):
        data_storage.clear_data({'email': 'emails', 'transaction': 'transactions'}.get(kind, kind))
        return {'success': True}
    data, label = payload.get('data'), payload.get('label')
    if (action != 'add' or kind not in KINDS or label not in (0, 1) or not data
            or not isinstance(data, dict if kind == 'transaction' else str)):
        return {'error': 'Invalid training sample or data type'}
    add = getattr(data_storage, f'add_{kind}_sample')
    add(data, label, payload.get('source', 'api'), payload.get('description', ''))
    return {'success': True}


def main():
    from model_registry import load, KINDS
    kind = sys.argv[1]
    payload = json.loads(sys.argv[2]) if len(sys.argv) > 2 else json.load(sys.stdin)
    with contextlib.redirect_stdout(io.StringIO()):
        if kind in ('stats', 'train', 'clear', 'add'):
            result = manage(kind, payload)
        elif kind == 'health':
            result = {}
            for name in KINDS:
                try:
                    info = load(name).model_metadata
                    result[name] = {'status': 'loaded', 'samples': info['total_samples']}
                except Exception:
                    result[name] = {'status': 'unavailable'}
        else:
            model = load(kind)
            if kind == 'email':
                result = model.predict_spam(payload['emailContent'])
            elif kind == 'transaction':
                result = model.predict_risk(payload['transactionData'])
            else:
                result = model.predict_risk(payload['activityData'], payload.get('activityType', 'general'))
                result['features'].pop('analyzed_messages', None)
            if result.get('note'):
                raise RuntimeError('Model prediction unavailable')
    print(json.dumps(result, default=json_default, allow_nan=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(json.dumps({"error": str(error)}))
        sys.exit(1)
