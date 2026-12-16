"""Stage 3 — exploratory data analysis for dashboard controls."""
import pandas as pd

def _series(ser):
    """24 hourly observations; null preserves missing data rather than inventing zero."""
    return [None if pd.isna(v) else round(float(v), 1) for v in ser.reindex(range(24))]

def analyze_data(df):
    d = df.copy()
    d["volume"] = d[["cars","bikes","buses","trucks"]].sum(axis=1)
    d["high"] = (d.congestion == "High").astype(float) * 100
    grouped=d.groupby("hour")
    # For compatibility the original hourly field remains numeric; interactive charts use null-aware data.
    volume = grouped.volume.mean().reindex(range(24), fill_value=0).round(1).tolist()
    speed = d.speed.mean()
    weather = d.groupby("weather", dropna=True).agg(records=("city","size"),volume=("volume","mean"),speed=("speed","mean"),high=("high","mean"))
    weather_rows=[]
    for name,row in weather.iterrows():
        weather_rows.append({"weather":str(name),"records":int(row.records),"volume":round(float(row.volume),1),
            "speed":None if pd.isna(row.speed) else round(float(row.speed),1),"high":round(float(row.high),1)})
    city_summary = d.groupby("city").agg(records=("city","size"),volume=("volume","mean"),speed=("speed","mean"),high=("high","mean")).sort_values("volume",ascending=False)
    city_rows=[]
    for name,row in city_summary.iterrows():
        city_rows.append({"city":str(name),"records":int(row.records),"volume":round(float(row.volume),1),
            "speed":None if pd.isna(row.speed) else round(float(row.speed),1),"high":round(float(row.high),1)})
    return {
        "records": len(d),
        "missing": int(df.isna().sum().sum()),
        "duplicates": int(df.duplicated().sum()),
        "vehicle_total": int(d.volume.sum()),
        "mean_speed": None if pd.isna(speed) else round(float(speed), 1),
        "distribution": d.congestion.value_counts().reindex(["Low","Medium","High"], fill_value=0).to_dict(),
        "hourly": volume,
        "hourly_metrics": {"volume":_series(grouped.volume.mean()),"speed":_series(grouped.speed.mean()),"congestion":_series(grouped.high.mean())},
        "hourly_day": {day:_series(d.loc[d.day==day].groupby("hour").volume.mean()) for day in ["Weekday","Weekend"]},
        "vehicles": {k:int(d[k].sum()) for k in ["cars","bikes","buses","trucks"]},
        "city": d.groupby("city").volume.mean().sort_values(ascending=False).round(1).to_dict(),
        "city_summary":city_rows,
        "weather_summary":weather_rows,
        "peak_hour":int(grouped.volume.mean().idxmax()) if len(d) else None,
        "heatmap": d.pivot_table(index="day", columns="hour", values="volume", aggfunc="mean").reindex(index=["Weekday","Weekend"],columns=range(24)).fillna(0).round(1).values.tolist(),
        "heatmap_counts": d.pivot_table(index="day", columns="hour", values="volume", aggfunc="size").reindex(index=["Weekday","Weekend"],columns=range(24)).fillna(0).astype(int).values.tolist(),
    }
