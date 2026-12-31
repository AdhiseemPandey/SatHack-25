"""Only load artifacts produced by the local training command."""
from pathlib import Path

MODEL_DIR = Path(__file__).resolve().parent / 'trained'
KINDS = ('email', 'transaction', 'daily_usage')


def build(kind):
    if kind == 'email':
        from email_scanner.model import AdvancedEmailSpamModel
        return AdvancedEmailSpamModel()
    if kind == 'transaction':
        from transaction_scanner.model import AdvancedTransactionRiskModel
        return AdvancedTransactionRiskModel()
    if kind == 'daily_usage':
        from daily_usage_scanner.model import AdvancedDailyUsageModel
        return AdvancedDailyUsageModel()
    raise ValueError('Unknown scanner')


def load(kind):
    model = build(kind)
    if not model.load_model(MODEL_DIR / f'{kind}.joblib'):
        raise RuntimeError(f'Train the {kind} model first')
    return model
