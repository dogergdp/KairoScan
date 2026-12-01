<!-- resources/views/maintenance.blade.php -->
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Under Maintenance</title>
    <style>
        body { display: flex; align-items: center; justify-content: center; height: 100vh; background: #f8fafc; font-family: sans-serif; }
        .container { text-align: center; }
        h1 { font-size: 3rem; color: #333; }
        p { color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <img src="{{ asset('images/app-logo.svg') }}" alt="KairoScan" style="height: 6rem; margin-bottom: 20px;">
        <h1>We'll be back soon!</h1>
        <p>Sorry for the inconvenience. We're performing some maintenance at the moment.<br>Please check back later.</p>
    </div>
</body>
</html>
